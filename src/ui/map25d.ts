import { t as _t } from '../i18n/index';
import type { PersistentProgress, ZoneId } from '../types';
import {
  buildDynamicConnectors,
  getRoomFogState,
  isDoorLocked,
  MAP_ROOM_IDS,
  MAP_ROOMS,
  pointInPolygon,
  type FogState,
  type MapFastTravelPoint,
  type MapRoomData,
  type MapVec2,
} from '../world/mapData';

export interface MapSelectionState {
  room: MapRoomData | null;
  fogState: FogState;
  poi: MapFastTravelPoint | null;
  poiUnlocked: boolean;
  canFastTravel: boolean;
  blockedReason: string | null;
}

export interface Map25DCallbacks {
  onSelectionChange: (sel: MapSelectionState) => void;
  onFastTravel: (zone: ZoneId, spawnX: number, spawnZ: number, title: string) => void;
  onUiSfx: (kind: 'move' | 'confirm' | 'cancel') => void;
  onBlockedNotice: (msg: string) => void;
}

/**
 * Interactive 2.5D Tilted-Plane Map Renderer & Controller.
 *
 * Projection math (map space -> 2.5D tilted screen space):
 *   x' = cx + (mx * cos(a) - my * sin(a)) * scaleX + my * skewX
 *   y' = cy + (mx * sin(a) + my * cos(a)) * scaleY
 *
 * All cursor hit-testing (`pointInPolygon`) and magnetic snap to rooms/POIs
 * are computed in un-tilted 2D map space via the exact inverse matrix (`screenToMap`).
 */
export class Map25DView {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: Map25DCallbacks;

  private progress: PersistentProgress | null = null;
  private custodianCombatActive = false;

  // Cursor in un-tilted 2D map space
  private cursorMap: MapVec2 = { x: 0, y: 155 };
  private snappedRoomId: ZoneId | null = 'vado_ceniza';
  private snappedPoiId: string | null = 'poi_vado_plaza';
  private animPhase = 0;

  // 2.5D tilted plane affine transform parameters (updated on resize/render)
  private cx = 240;
  private cy = 190;
  private matA = 1;
  private matB = 0;
  private matC = 0;
  private matD = 1;

  constructor(canvas: HTMLCanvasElement, cb: Map25DCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.cb = cb;

    this.canvas.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    this.canvas.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
  }

  syncState(progress: PersistentProgress, custodianCombatActive: boolean, resetCursorToCurrent = false): void {
    this.progress = progress;
    this.custodianCombatActive = custodianCombatActive;
    if (resetCursorToCurrent) {
      const curRoom = MAP_ROOMS[progress.zone];
      if (curRoom) {
        const poi = curRoom.fast_travel_points[0];
        this.cursorMap = poi ? { ...poi.local_pos } : { ...curRoom.center };
      }
    }
    this.updateSelectionFromCursor(false);
    this.render();
  }

  /** Step directional cursor navigation (supports 350ms repeat-delay discrete snap or analog move). */
  moveCursorStep(dx: number, dy: number): void {
    if (!this.progress || (dx === 0 && dy === 0)) return;
    // Try snapping to the best visible room in the requested direction first
    const visibleRooms = this.getSelectableRooms();
    if (visibleRooms.length > 0) {
      const curX = this.cursorMap.x;
      const curY = this.cursorMap.y;
      let bestRoom: MapRoomData | null = null;
      let bestScore = Infinity;

      const len = Math.hypot(dx, dy) || 1;
      const ndx = dx / len;
      const ndy = dy / len;

      for (const r of visibleRooms) {
        if (r.id === this.snappedRoomId) continue;
        const target = r.fast_travel_points[0]?.local_pos ?? r.center;
        const vx = target.x - curX;
        const vy = target.y - curY;
        const dist = Math.hypot(vx, vy);
        if (dist < 4) continue;
        const dot = (vx * ndx + vy * ndy) / dist;
        if (dot > 0.35) {
          const score = dist * (1.6 - dot);
          if (score < bestScore) {
            bestScore = score;
            bestRoom = r;
          }
        }
      }

      if (bestRoom) {
        const target = bestRoom.fast_travel_points[0]?.local_pos ?? bestRoom.center;
        this.cursorMap = { x: target.x, y: target.y };
        this.cb.onUiSfx('move');
        this.updateSelectionFromCursor(true);
        this.render();
        return;
      }
    }

    // Free movement fallback clamped to map bounds
    this.cursorMap.x = Math.max(-285, Math.min(285, this.cursorMap.x + dx * 42));
    this.cursorMap.y = Math.max(-245, Math.min(290, this.cursorMap.y + dy * 42));
    this.cb.onUiSfx('move');
    this.updateSelectionFromCursor(true);
    this.render();
  }

  /** Smooth analog movement in un-tilted map space for controller stick. */
  moveCursorAnalog(ax: number, ay: number, dt: number): void {
    if (!this.progress) return;
    if (Math.abs(ax) < 0.2 && Math.abs(ay) < 0.2) return;
    const speed = 220;
    this.cursorMap.x = Math.max(-285, Math.min(285, this.cursorMap.x + ax * speed * dt));
    this.cursorMap.y = Math.max(-245, Math.min(290, this.cursorMap.y + ay * speed * dt));
    this.applySoftMagneticSnap(dt);
    this.updateSelectionFromCursor(true);
    this.render();
  }

  focusRoom(zoneId: ZoneId): void {
    const room = MAP_ROOMS[zoneId];
    if (!room) return;
    const target = room.fast_travel_points[0]?.local_pos ?? room.center;
    this.cursorMap = { x: target.x, y: target.y };
    this.updateSelectionFromCursor(true);
    this.render();
  }

  tick(dt: number): void {
    this.animPhase += dt;
    this.render();
  }

  getSelection(): MapSelectionState {
    return this.computeSelection();
  }

  confirmFastTravel(): boolean {
    const sel = this.computeSelection();
    if (!sel.room || !sel.poi) {
      this.cb.onUiSfx('cancel');
      this.cb.onBlockedNotice(_t('ui.map25d.selecciona_una_region_descubierta_con'));
      return false;
    }
    if (!sel.canFastTravel) {
      this.cb.onUiSfx('cancel');
      if (sel.blockedReason) this.cb.onBlockedNotice(sel.blockedReason);
      return false;
    }
    this.cb.onUiSfx('confirm');
    this.cb.onFastTravel(sel.room.id, sel.poi.spawnX, sel.poi.spawnZ, sel.poi.title);
    return true;
  }

  private getSelectableRooms(): MapRoomData[] {
    if (!this.progress) return [];
    const list: MapRoomData[] = [];
    for (const id of MAP_ROOM_IDS) {
      const fog = getRoomFogState(id, this.progress);
      if (fog !== 'undiscovered') {
        list.push(MAP_ROOMS[id]);
      }
    }
    return list;
  }

  private updateTransformMetrics(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(rect.width || 560));
    const h = Math.max(240, Math.round(rect.height || 380));
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 2.5D tilted orthographic plane: gentle rotation + vertical foreshortening + isometric skew
    const baseScale = Math.min(w / 650, h / 505);
    const angle = -0.11; // subtle 6.3° tabletop angle
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const scaleX = baseScale * 1.02;
    const scaleY = baseScale * 0.72; // 2.5D vertical foreshortening
    const skewX = baseScale * 0.14;  // 2.5D plane skew

    this.cx = w * 0.5;
    this.cy = h * 0.475;
    this.matA = cosA * scaleX;
    this.matB = -sinA * scaleX + skewX;
    this.matC = sinA * scaleY;
    this.matD = cosA * scaleY;
  }

  /** Projects un-tilted 2D map coordinates into tilted 2.5D canvas coordinates. */
  public mapToScreen(pt: MapVec2, elevationPx = 0): MapVec2 {
    return {
      x: this.cx + this.matA * pt.x + this.matB * pt.y,
      y: this.cy + this.matC * pt.x + this.matD * pt.y - elevationPx,
    };
  }

  /** Exact inverse projection: screen canvas coordinates -> un-tilted 2D map space. */
  public screenToMap(sx: number, sy: number): MapVec2 {
    const dx = sx - this.cx;
    const dy = sy - this.cy;
    const det = this.matA * this.matD - this.matB * this.matC;
    if (Math.abs(det) < 1e-6) return { x: 0, y: 0 };
    return {
      x: (this.matD * dx - this.matB * dy) / det,
      y: (-this.matC * dx + this.matA * dy) / det,
    };
  }

  private applySoftMagneticSnap(dt: number): void {
    const rooms = this.getSelectableRooms();
    let closestPt: MapVec2 | null = null;
    let minDist = 34;
    for (const r of rooms) {
      const target = r.fast_travel_points[0]?.local_pos ?? r.center;
      const d = Math.hypot(target.x - this.cursorMap.x, target.y - this.cursorMap.y);
      if (d < minDist) {
        minDist = d;
        closestPt = target;
      }
    }
    if (closestPt) {
      const pull = Math.min(1, dt * 8);
      this.cursorMap.x += (closestPt.x - this.cursorMap.x) * pull;
      this.cursorMap.y += (closestPt.y - this.cursorMap.y) * pull;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.progress) return;
    this.updateTransformMetrics();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    // Hit-test in un-tilted map space!
    this.cursorMap = this.screenToMap(sx, sy);
    this.updateSelectionFromCursor(true);
    this.render();
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.progress) return;
    this.updateTransformMetrics();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const prevRoom = this.snappedRoomId;
    this.cursorMap = this.screenToMap(sx, sy);
    this.updateSelectionFromCursor(true);
    if (this.snappedRoomId && this.snappedRoomId === prevRoom) {
      // Clicking the already-focused room triggers fast travel if eligible
      const sel = this.computeSelection();
      if (sel.canFastTravel) {
        this.confirmFastTravel();
        return;
      }
    } else if (this.snappedRoomId) {
      this.cb.onUiSfx('move');
    }
    this.render();
  }

  private updateSelectionFromCursor(notify: boolean): void {
    if (!this.progress) return;
    const prevRoom = this.snappedRoomId;
    const prevPoi = this.snappedPoiId;

    let hitRoom: MapRoomData | null = null;
    let hitPoi: MapFastTravelPoint | null = null;

    // 1. Check POI proximity in un-tilted map space first
    let bestPoiDist = 36;
    for (const id of MAP_ROOM_IDS) {
      const fog = getRoomFogState(id, this.progress);
      if (fog === 'undiscovered') continue;
      const room = MAP_ROOMS[id];
      for (const poi of room.fast_travel_points) {
        const d = Math.hypot(poi.local_pos.x - this.cursorMap.x, poi.local_pos.y - this.cursorMap.y);
        if (d < bestPoiDist) {
          bestPoiDist = d;
          hitRoom = room;
          hitPoi = poi;
        }
      }
    }

    // 2. Exact point-in-polygon check in un-tilted map space
    if (!hitRoom) {
      for (const id of MAP_ROOM_IDS) {
        const fog = getRoomFogState(id, this.progress);
        if (fog === 'undiscovered') continue;
        const room = MAP_ROOMS[id];
        if (pointInPolygon(this.cursorMap, room.polygon_points)) {
          hitRoom = room;
          hitPoi = room.fast_travel_points[0] ?? null;
          break;
        }
      }
    }

    // 3. Soft magnetic snap to nearest visible room center within 68 map units
    if (!hitRoom) {
      let bestRoomDist = 68;
      for (const id of MAP_ROOM_IDS) {
        const fog = getRoomFogState(id, this.progress);
        if (fog === 'undiscovered') continue;
        const room = MAP_ROOMS[id];
        const d = Math.hypot(room.center.x - this.cursorMap.x, room.center.y - this.cursorMap.y);
        if (d < bestRoomDist) {
          bestRoomDist = d;
          hitRoom = room;
          hitPoi = room.fast_travel_points[0] ?? null;
        }
      }
    }

    this.snappedRoomId = hitRoom?.id ?? null;
    this.snappedPoiId = hitPoi?.poi_id ?? null;

    if (notify && (prevRoom !== this.snappedRoomId || prevPoi !== this.snappedPoiId)) {
      this.cb.onSelectionChange(this.computeSelection());
    } else if (!notify) {
      this.cb.onSelectionChange(this.computeSelection());
    }
  }

  private computeSelection(): MapSelectionState {
    if (!this.progress || !this.snappedRoomId) {
      return {
        room: null,
        fogState: 'undiscovered',
        poi: null,
        poiUnlocked: false,
        canFastTravel: false,
        get blockedReason() { return _t('ui.map25d.mueve_el_cursor_sobre_una'); },
      };
    }

    const room = MAP_ROOMS[this.snappedRoomId];
    const fogState = getRoomFogState(room.id, this.progress);
    const poi =
      room.fast_travel_points.find((p) => p.poi_id === this.snappedPoiId) ??
      room.fast_travel_points[0] ??
      null;
    const unlockedSet = new Set(this.progress.unlockedFastTravelPois ?? ['poi_vado_plaza']);
    const poiUnlocked = Boolean(
      poi && (poi.unlocked || unlockedSet.has(poi.poi_id) || fogState === 'current' || fogState === 'discovered')
    );

    let canFastTravel = false;
    let blockedReason: string | null = null;

    if (fogState === 'undiscovered' || fogState === 'adjacent_hint') {
      blockedReason = _t('ui.map25d.region_aun_cubierta_por_la');
    } else if (fogState === 'current') {
      blockedReason = _t('ui.map25d.te_encuentras_actualmente_en_esta');
    } else if (this.custodianCombatActive) {
      blockedReason = _t('ui.map25d.viaje_rapido_bloqueado_durante_combate');
    } else if (!poi || !poiUnlocked) {
      blockedReason = _t('ui.map25d.punto_de_viaje_rapido_aun');
    } else {
      canFastTravel = true;
    }

    return {
      room,
      fogState,
      poi,
      poiUnlocked,
      canFastTravel,
      blockedReason,
    };
  }

  render(): void {
    if (!this.progress) return;
    this.updateTransformMetrics();
    const ctx = this.ctx;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 560));
    const h = Math.max(240, Math.round(rect.height || 380));

    ctx.clearRect(0, 0, w, h);

    // 1. Subtle 2.5D tilted cartographic grid lines on the base plane
    ctx.save();
    ctx.strokeStyle = 'rgba(181, 147, 83, 0.11)';
    ctx.lineWidth = 1;
    for (let gx = -280; gx <= 280; gx += 70) {
      const p1 = this.mapToScreen({ x: gx, y: -250 });
      const p2 = this.mapToScreen({ x: gx, y: 290 });
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    for (let gy = -240; gy <= 210; gy += 75) {
      const p1 = this.mapToScreen({ x: -290, y: gy });
      const p2 = this.mapToScreen({ x: 290, y: gy });
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Dynamic door connectors (generated from MapRoomData doors, never hardcoded!)
    const connectors = buildDynamicConnectors(this.progress);
    for (const conn of connectors) {
      const fFrom = getRoomFogState(conn.fromRoomId, this.progress);
      const fTo = getRoomFogState(conn.toRoomId, this.progress);
      if (fFrom === 'undiscovered' && fTo === 'undiscovered') continue;

      const p1 = this.mapToScreen(conn.fromPos, 5);
      const p2 = this.mapToScreen(conn.toPos, 5);
      const isHintOnly = fFrom === 'adjacent_hint' || fTo === 'adjacent_hint';

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      if (conn.isLocked) {
        ctx.strokeStyle = 'rgba(235, 92, 92, 0.85)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2.4;
      } else if (isHintOnly) {
        ctx.strokeStyle = 'rgba(181, 147, 83, 0.45)';
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1.8;
      } else {
        ctx.strokeStyle = 'rgba(114, 224, 238, 0.72)';
        ctx.lineWidth = 2.6;
      }
      ctx.stroke();

      // Door anchor pips
      for (const dp of [p1, p2]) {
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = conn.isLocked ? '#ff6a6a' : isHintOnly ? '#b59353' : '#9ef4ff';
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Draw irregular room polygons sorted back-to-front (north -> south) for clean 2.5D overlap
    const sortedRooms = [...MAP_ROOM_IDS]
      .map((id) => MAP_ROOMS[id])
      .sort((a, b) => a.center.y - b.center.y);

    const pulse = 0.5 + 0.5 * Math.sin(this.animPhase * 3.4);

    for (const room of sortedRooms) {
      const fog = getRoomFogState(room.id, this.progress);
      if (fog === 'undiscovered') continue;

      const isSelected = this.snappedRoomId === room.id;
      const elev = fog === 'current' ? 10 : isSelected ? 8 : fog === 'discovered' ? 5 : 2;
      const basePts = room.polygon_points.map((pt) => this.mapToScreen(pt, 0));
      const topPts = room.polygon_points.map((pt) => this.mapToScreen(pt, elev));

      ctx.save();

      // 2.5D extruded slab side walls
      if (fog !== 'adjacent_hint') {
        ctx.beginPath();
        for (let i = 0; i < basePts.length; i++) {
          const next = (i + 1) % basePts.length;
          ctx.moveTo(topPts[i].x, topPts[i].y);
          ctx.lineTo(topPts[next].x, topPts[next].y);
          ctx.lineTo(basePts[next].x, basePts[next].y);
          ctx.lineTo(basePts[i].x, basePts[i].y);
          ctx.closePath();
        }
        ctx.fillStyle =
          fog === 'current'
            ? 'rgba(26, 68, 86, 0.78)'
            : 'rgba(16, 20, 28, 0.78)';
        ctx.fill();
      }

      // Top face polygon
      ctx.beginPath();
      topPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();

      if (fog === 'current') {
        ctx.fillStyle = `rgba(34, 96, 118, ${0.78 + pulse * 0.14})`;
        ctx.strokeStyle = isSelected ? '#ffffff' : '#8ef4ff';
        ctx.lineWidth = isSelected ? 2.6 : 2.1;
      } else if (fog === 'discovered') {
        ctx.fillStyle = isSelected ? 'rgba(54, 72, 92, 0.86)' : 'rgba(28, 34, 46, 0.82)';
        ctx.strokeStyle = isSelected ? '#9ef4ff' : 'rgba(181, 147, 83, 0.68)';
        ctx.lineWidth = isSelected ? 2.4 : 1.5;
      } else {
        // adjacent_hint
        ctx.fillStyle = isSelected ? 'rgba(34, 38, 48, 0.56)' : 'rgba(18, 22, 30, 0.42)';
        ctx.strokeStyle = isSelected ? 'rgba(220, 196, 138, 0.82)' : 'rgba(160, 150, 132, 0.42)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.4;
      }

      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Room label
      const labelPos = this.mapToScreen(room.center, elev + 12);
      ctx.font = `700 12px "Spectral", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(8, 10, 14, 0.85)';
      const titleText = fog === 'adjacent_hint' ? _t('ui.map25d.inexplorado') : room.name;
      ctx.fillText(titleText, labelPos.x + 1, labelPos.y + 1);
      ctx.fillStyle =
        fog === 'current'
          ? '#f4fdff'
          : fog === 'discovered'
          ? '#e8dfc8'
          : '#9e9788';
      ctx.fillText(titleText, labelPos.x, labelPos.y);

      // Fast Travel POI diamonds
      if (fog === 'current' || fog === 'discovered') {
        const unlockedSet = new Set(this.progress.unlockedFastTravelPois ?? ['poi_vado_plaza']);
        for (const poi of room.fast_travel_points) {
          const pScreen = this.mapToScreen(poi.local_pos, elev + 2);
          const unlocked = poi.unlocked || unlockedSet.has(poi.poi_id) || fog === 'current' || fog === 'discovered';
          const r = isSelected ? 6.5 : 5.2;

          ctx.save();
          ctx.translate(pScreen.x, pScreen.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = fog === 'current' ? '#ffffff' : unlocked ? '#72e0ee' : '#6d695e';
          ctx.strokeStyle = '#12161f';
          ctx.lineWidth = 1.5;
          ctx.fillRect(-r, -r, r * 2, r * 2);
          ctx.strokeRect(-r, -r, r * 2, r * 2);
          ctx.restore();
        }
      }

      // Live Sela marker on current room
      if (fog === 'current') {
        const markerPos = this.mapToScreen(room.center, elev + 2);
        ctx.beginPath();
        ctx.arc(markerPos.x, markerPos.y, 8 + pulse * 4, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(114, 224, 238, ${0.7 - pulse * 0.45})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Locked door icons
      for (const door of room.doors) {
        if (isDoorLocked(door, this.progress)) {
          const dp = this.mapToScreen(door.local_pos, elev + 3);
          ctx.fillStyle = '#ff6a6a';
          ctx.font = '700 10px sans-serif';
          ctx.fillText('✕', dp.x, dp.y - 7);
        }
      }

      ctx.restore();
    }

    // 4. Cursor reticle projected onto the 2.5D plane
    const curScreen = this.mapToScreen(this.cursorMap, 10);
    ctx.save();
    ctx.translate(curScreen.x, curScreen.y);
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 1.8;
    const cr = 11 + pulse * 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, cr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-cr - 5, 0);
    ctx.lineTo(-cr + 3, 0);
    ctx.moveTo(cr - 3, 0);
    ctx.lineTo(cr + 5, 0);
    ctx.moveTo(0, -cr - 5);
    ctx.lineTo(0, -cr + 3);
    ctx.moveTo(0, cr - 3);
    ctx.lineTo(0, cr + 5);
    ctx.stroke();
    ctx.restore();

    // 5. Compass & Fog legend in canvas corner
    ctx.save();
    ctx.font = '700 11px "Spectral", Georgia, serif';
    ctx.fillStyle = 'rgba(214, 198, 165, 0.78)';
    ctx.textAlign = 'right';
    ctx.fillText('N ▲', w - 14, 20);
    ctx.restore();
  }
}

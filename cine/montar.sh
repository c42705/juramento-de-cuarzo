#!/bin/bash
# cine/montar.sh <final> <ancho> <fps>: renderiza y mezcla narracion, musica y efectos -> cine/borradores/<final>.mp4
cd "$(dirname "$0")/.." || exit 1; e=$1; mkdir -p cine/borradores; v=$(mktemp --suffix=.mp4); A=assets/audio
node --experimental-websocket cine/render.mjs video "$e" "$v" "${2:-960}" "${3:-24}" || exit 1
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$v")
case $e in # musica, retardo de la voz (ms), efecto:ms...
 shatter) m=bgm_custodian_epic; r=1500; fx=(sfx_spell:8300 sfx_boss_phase:12150 sfx_sword_blam:12200 sfx_sword_bloom:16600);;
 seal) m=bgm_title; r=2500; fx=(sfx_spell:12700 sfx_heal:19800 sfx_sword_bloom:22500);;
 ash) m=bgm_vado; r=2500; fx=(sfx_spell:5700 sfx_sword_bloom:9000);;
esac
in=(-i "$v" -i $A/$m.mp3 -i $A/vo_ending_$e.mp3); f="[1:a]atrim=0:$d,volume=0.42,afade=in:d=1.5,afade=out:st=$(echo "$d-2.5"|bc):d=2.5[m];[2:a]adelay=$r:all=1,volume=1.25[v]"; mz="[m][v]"; n=3
for x in "${fx[@]}"; do in+=(-i $A/${x%%:*}.wav); f+=";[$n:a]adelay=${x##*:}:all=1,volume=0.8[f$n]"; mz+="[f$n]"; n=$((n+1)); done
ffmpeg -v error -y "${in[@]}" -filter_complex "$f;${mz}amix=inputs=$((n-1)):normalize=0:duration=longest,alimiter=limit=0.9[a]" -map 0:v -map "[a]" -t "$d" -c:v copy -c:a aac -b:a 160k -movflags +faststart cine/borradores/$e.mp4; rm -f "$v"

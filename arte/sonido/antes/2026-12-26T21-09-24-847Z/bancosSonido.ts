// Bancos de sonido: los escribe tools/sonido/aplica.mjs a partir de decisiones.json. Vacio = suena como siempre.
export const BANCOS: Record<string,{archivos:string[]; modo:'uno'|'azar'|'capas'; volumen:number; bucle?:boolean; base?:number}> = {};

(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const BLOCK_LABELS={rol:'Rol',tarea:'Tarea',contexto:'Contexto',tono:'Tono y estilo',formato:'Formato de salida',restricciones:'Restricciones y límites'};
const state={level:'basic',idea:'',category:'auto',questions:[],answers:[],index:0,blocks:[],analysis:null,current:null,phase:'start',activeTemplate:null};

/* ===== MOTOR INICIO ===== */
/* Estructura una solicitud en seis bloques con reglas locales.
   No usa red, ni modelos, ni almacenamiento: todo ocurre en el navegador. */

const ACC=/[\u0300-\u036f]/g;
function plain(s){return String(s==null?'':s).normalize('NFD').replace(ACC,'').toLowerCase()}
function tidy(s){return String(s==null?'':s).replace(/\s+/g,' ').replace(/^[\s,;:.!?\-–—«»"']+/,'').replace(/[\s,;:\-–—]+$/,'').trim()}
function endDot(s){const t=tidy(s);if(!t)return '';return /[.!?…]$/.test(t)?t:t+'.'}
function capFirst(s){const t=String(s||'');return t?t.charAt(0).toUpperCase()+t.slice(1):t}
function lowerFirst(s){
  const t=String(s||'');
  if(!t)return t;
  const first=t.split(/\s+/)[0];
  if(/^[A-ZÁÉÍÓÚÑ]{2,}$/.test(first))return t;
  return t.charAt(0).toLowerCase()+t.slice(1);
}
function firstClause(s){
  const t=String(s||'').split(/[.;]/)[0];
  return tidy(t).replace(/[.,;:]+$/,'');
}
function joinList(items){
  const a=(items||[]).filter(Boolean);
  if(!a.length)return '';
  if(a.length===1)return a[0];
  if(a.length===2)return a[0]+' y '+a[1];
  return a.slice(0,-1).join(', ')+' y '+a[a.length-1];
}
function uniqueBy(list,key){
  const seen=new Set(),out=[];
  (list||[]).forEach(x=>{const k=key(x);if(seen.has(k))return;seen.add(k);out.push(x)});
  return out;
}
function wordCount(text){const t=String(text||'').trim();return t?t.split(/\s+/).length:0}

const SEP='\u0001';
function sentences(text){
  const raw=String(text||'').replace(/\r/g,'').replace(/[ \t]+/g,' ').trim();
  const marked=raw.replace(/([.!?…])\s+/g,'$1'+SEP).replace(/\n+/g,SEP).replace(/;\s+/g,SEP);
  return marked.split(SEP).map(tidy).filter(s=>s.length>1);
}

/* ---------- Léxicos ---------- */
const CHANNELS=[
  {re:/\binstagram\b|\big\b|\breels?\b|\bstories\b/,label:'Instagram',inPhrase:'Instagram',social:true},
  {re:/\btiktok\b/,label:'TikTok',inPhrase:'TikTok',social:true},
  {re:/\bfacebook\b|\bfb\b/,label:'Facebook',inPhrase:'Facebook',social:true},
  {re:/\bwhatsapp\b|\bwsp\b|\bwpp\b/,label:'WhatsApp',inPhrase:'WhatsApp',social:false},
  {re:/\byoutube\b/,label:'YouTube',inPhrase:'YouTube',social:true},
  {re:/\blinkedin\b/,label:'LinkedIn',inPhrase:'LinkedIn',social:true},
  {re:/\btwitter\b|\btuits?\b|\btweets?\b/,label:'X (Twitter)',inPhrase:'X',social:true},
  {re:/\bblog\b/,label:'blog',inPhrase:'el blog',social:false},
  {re:/\bcorreo\b|\bemail\b|\be-mail\b|\bnewsletter\b|\bboletin\b/,label:'correo electrónico',inPhrase:'el correo electrónico',social:false},
  {re:/\bpagina web\b|\bsitio web\b|\blanding\b|\bweb\b/,label:'página web',inPhrase:'la página web',social:false},
  {re:/\bpodcast\b/,label:'pódcast',inPhrase:'el pódcast',social:false}
];
const TONE_LEX=[
  ['juvenil',['juvenil','juveniles']],
  ['cercano',['cercano','cercana','amigable','calido','calida','cercania']],
  ['profesional',['profesional','profesionales']],
  ['formal',['formal','serio','seria','institucional','corporativo']],
  ['informal',['informal','relajado','relajada','casual','descomplicado','parchado','parchada','parcero','tranquilo']],
  ['divertido',['divertido','divertida','comico','humor','chistoso','alegre']],
  ['elegante',['elegante','sofisticado','sofisticada','premium','exclusivo','minimalista','lujoso']],
  ['directo',['directo','directa','concreto','concreta','sin rodeos']],
  ['técnico',['tecnico','tecnica','especializado','preciso']],
  ['persuasivo',['persuasivo','vendedor','comercial','convincente','llamativo']],
  ['inspirador',['inspirador','emotivo','aspiracional','motivador']],
  ['sencillo',['sencillo','simple','claro','facil','cotidiano']],
  ['respetuoso',['respetuoso','amable','cordial','inclusivo']],
  ['académico',['academico','cientifico','riguroso']]
];
const TONE_WORDS_RE=new RegExp('^(?:'+TONE_LEX.map(x=>x[1].join('|')).join('|')+')$');
const DOMAINS=[
  ['moda urbana',['moda','ropa','gorra','camiseta','camisa','zapatilla','tenis','outfit','streetwear','boutique','vestido','jean']],
  ['gastronomía',['restaurante','comida','cocina','menu','chef','postre','cafe','panaderia','receta','torta','pizza','helado']],
  ['tecnología',['software','app','aplicacion','tecnologia','programacion','codigo','inteligencia artificial','dispositivo','celular','computador']],
  ['salud y bienestar',['salud','medico','clinica','terapia','nutricion','ejercicio','gimnasio','fitness','bienestar']],
  ['educación e investigación',['curso','clase','colegio','universidad','estudiante','docente','materia','examen','tarea escolar','aprendizaje','tesis','ensayo','investigacion','resumen','marco teorico','monografia','academico','bibliografia','metodologia']],
  ['gestión empresarial y oficina',['informe','junta directiva','gerencia','gerente','reunion','acta','memorando','operaciones','equipo','empleados','recursos humanos','rrhh','proyecto','proceso','cronograma','flujo de trabajo','administrativo','gestion','estrategia empresarial','directorio']],
  ['inmobiliaria',['apartamento','arriendo','inmueble','finca','terreno','propiedad','vivienda']],
  ['turismo',['turismo','viaje','hotel','tour','destino','playa','excursion']],
  ['belleza',['maquillaje','skincare','belleza','cosmetico','perfume','cabello','cuidado facial']],
  ['música y entretenimiento',['musica','cancion','banda','concierto','evento','fiesta','podcast']],
  ['finanzas',['finanzas','inversion','prestamo','presupuesto','contabilidad','impuestos','credito']],
  ['servicios profesionales',['consultoria','contrato','propuesta','cliente','proyecto','reunion']],
  ['mascotas',['mascota','perro','gato','veterinaria']],
  ['deporte',['deporte','futbol','equipo','entrenamiento','torneo']],
  ['marketing y ventas',['marketing','ventas','promocion','campana','publicidad','clientes','marca']]
];
const OBJECT_STEMS=['gorra','camiseta','camisa','vestido','ropa','zapato','zapatilla','teni','bolso','mochila','accesorio','perfume','crema','maquillaje','joya','reloj','celular','computador','portatil','libro','curso','postre','torta','comida','cafe','paquete','tour','apartamento','casa','mascota','suplemento','juguete','vela','flor','artesania','software','aplicacion','app','mueble','cuadro','planta','bicicleta','audifono','videojuego','silla','mesa','pan','pizza','helado','uniforme','tela'];
const DELIVERABLES=[
  {re:/\bcaptions?\b/,sing:'caption',plural:'captions',g:'m',cat:'writing'},
  {re:/\bpublicacion(?:es)?\b|\bposts?\b/,sing:'publicación',plural:'publicaciones',g:'f',cat:'writing'},
  {re:/\barticulos?\b/,sing:'artículo',plural:'artículos',g:'m',cat:'writing'},
  {re:/\bcorreos?\b|\bemails?\b/,sing:'correo',plural:'correos',g:'m',cat:'writing'},
  {re:/\bguiones?\b/,sing:'guion',plural:'guiones',g:'m',cat:'writing'},
  {re:/\bdiscursos?\b/,sing:'discurso',plural:'discursos',g:'m',cat:'writing'},
  {re:/\bboletines?\b|\bnewsletters?\b/,sing:'boletín',plural:'boletines',g:'m',cat:'writing'},
  {re:/\bresenas?\b/,sing:'reseña',plural:'reseñas',g:'f',cat:'writing'},
  {re:/\bcampanas?\b/,sing:'campaña',plural:'campañas',g:'f',cat:'work'},
  {re:/\binformes?\b/,sing:'informe',plural:'informes',g:'m',cat:'work'},
  {re:/\bpropuestas?\b/,sing:'propuesta',plural:'propuestas',g:'f',cat:'work'},
  {re:/\bplanes?\b/,sing:'plan',plural:'planes',g:'m',cat:'work'},
  {re:/\bresumen(?:es)?\b/,sing:'resumen',plural:'resúmenes',g:'m',cat:'learning'},
  {re:/\bexplicacion(?:es)?\b/,sing:'explicación',plural:'explicaciones',g:'f',cat:'learning'},
  {re:/\blistas?\b/,sing:'lista',plural:'listas',g:'f',cat:'writing'},
  {re:/\bideas?\b/,sing:'idea',plural:'ideas',g:'f',cat:'writing'},
  {re:/\blogotipos?\b|\blogos?\b/,sing:'logotipo',plural:'logotipos',g:'m',cat:'images'},
  {re:/\bimagen(?:es)?\b|\bfotos?\b|\brenders?\b|\bilustracion(?:es)?\b|\bportadas?\b|\bbanners?\b|\bposters?\b/,sing:'imagen',plural:'imágenes',g:'f',cat:'images'},
  {re:/\bpresentacion(?:es)?\b|\bdiapositivas?\b/,sing:'presentación',plural:'presentaciones',g:'f',cat:'work'},
  {re:/\bcodigo\b|\bscript\b|\bprograma\b/,sing:'código',plural:'códigos',g:'m',cat:'general'},
  {re:/\bejercicios?\b/,sing:'ejercicio',plural:'ejercicios',g:'m',cat:'learning'},
  {re:/\btraduccion(?:es)?\b/,sing:'traducción',plural:'traducciones',g:'f',cat:'writing'},
  {re:/\bcurriculum\b|\bcv\b/,sing:'currículum',plural:'currículums',g:'m',cat:'work'},
  {re:/\bdescripcion(?:es)?\b/,sing:'descripción',plural:'descripciones',g:'f',cat:'writing'}
];
const SHAPES={
  caption:'Texto continuo de pocas líneas, con una idea por frase.',
  'publicación':'Publicación con gancho inicial, desarrollo breve y cierre claro.',
  'artículo':'Artículo con título, introducción, secciones con subtítulos y cierre.',
  correo:'Correo con asunto, saludo, cuerpo breve y cierre con una sola petición.',
  guion:'Guion por escenas, con encabezados y acciones o diálogos.',
  discurso:'Discurso con apertura, desarrollo y cierre que se pueda leer en voz alta.',
  'boletín':'Boletín con asunto, introducción breve y secciones cortas.',
  'reseña':'Reseña con contexto, valoración y recomendación final.',
  'campaña':'Campaña con objetivo, público, mensajes y canales.',
  informe:'Informe con resumen inicial, secciones numeradas y conclusión.',
  propuesta:'Propuesta con problema, solución, alcance y condiciones.',
  plan:'Plan con fases numeradas, actividades y responsables.',
  'resumen':'Resumen en párrafos breves con las ideas principales al inicio.',
  'explicación':'Explicación paso a paso con un ejemplo concreto.',
  lista:'Lista numerada, una idea por línea.',
  idea:'Lista numerada de ideas, una por línea.',
  logotipo:'Descripción del logotipo: concepto, formas, tipografía y colores.',
  imagen:'Descripción visual en un párrafo: sujeto, composición, luz, estilo y formato.',
  'presentación':'Diapositivas con título y de tres a cinco puntos por lámina.',
  'código':'Código completo y ejecutable, con comentarios breves.',
  ejercicio:'Enunciado, desarrollo y respuesta separada.',
  'traducción':'Texto traducido con el mismo orden y sentido del original.',
  'currículum':'Currículum en secciones: perfil, experiencia, formación y habilidades.',
  descripción:'Descripción ordenada de lo esencial a lo accesorio.',
  texto:'Texto organizado en párrafos breves con títulos cuando ayuden a leer.',
  documento:'Documento con título, secciones y cierre.',
  respuesta:'Respuesta directa primero y luego el detalle.'
};
const GENERIC_UNITS=['opciones','versiones','variantes','alternativas','propuestas','ejemplos','ideas'];

/* ---------- Detectores ---------- */
function negatedAt(str,index){
  const pre=plain(str.slice(Math.max(0,index-30),index));
  return /(?:^|\s)(?:no|sin|nunca|nada de|que no sea|que no suene|que no quede)(?:\s+(?:tan|muy|ser|sea|suene|quede|use|usar|incluya)){0,3}\s*$/.test(pre);
}
function findChannel(text){
  const low=plain(text);
  for(const c of CHANNELS){if(c.re.test(low))return c}
  return null;
}
function findAudience(raw){
  const low=plain(raw);
  const re=/\b(gente|publico|audiencia|clientes?|compradores?|jovenes?|adolescentes?|adultos?|ninos?|ninas?|estudiantes?|profesionales?|empresas?|emprendedores?|turistas?|mujeres|hombres|mamas?|padres?|docentes?|vecinos?)\b/g;
  let m;
  while((m=re.exec(low))){
    let i=m.index;
    const pre=low.slice(Math.max(0,i-30),i);
    if(/(?:conseguir|atraer|ganar|buscar|busco|aumentar|mas|para)\s+(?:mas\s+)?$/.test(pre)&&/conseguir|atraer|ganar|buscar|busco|aumentar/.test(pre))continue;
    const tail0=low.slice(i);
    const link=tail0.match(/^(publico(?:\s+objetivo)?|audiencia|gente)\s+(?:es|son)\s+/);
    if(link)i+=link[0].length;
    const tail=raw.slice(i);
    const cut=tail.search(/[.,;:\n!?]/);
    const end=cut>0?i+cut:Math.min(raw.length,i+56);
    let phrase=tidy(raw.slice(i,end));
    phrase=tidy(phrase.replace(/^(a|al|de|del|para|los|las|el|la|es|son)\s+/i,''));
    const w=phrase.split(/\s+/);
    if(w.length>7)phrase=w.slice(0,7).join(' ');
    if(phrase.length>=3)return phrase;
  }
  return '';
}
function findProduct(text){
  const low=' '+plain(text)+' ';
  for(const stem of OBJECT_STEMS){
    const re=new RegExp('\\b'+stem+'(?:s|es)?\\b');
    const m=low.match(re);
    if(m)return m[0];
  }
  return '';
}
function findPrice(raw){
  const re=/(?:\$|COP|USD|EUR|€)\s?\d[\d.,]*|\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?\b|\b\d[\d.,]*\s?(?:mil|k|pesos|cop|dolares|usd|euros?|eur)\b/gi;
  let m;
  while((m=re.exec(raw))){
    const value=tidy(m[0]);
    const win=raw.slice(Math.max(0,m.index-28),m.index+m[0].length+18);
    const looksMoney=/(?:\$|cop|usd|eur|€|pesos|dolares|euros|precio|vale|cuesta|promocion|oferta)/i.test(win)||/\ba\s*$/i.test(raw.slice(Math.max(0,m.index-4),m.index));
    if(looksMoney)return value;
  }
  return '';
}
function findPlace(raw){
  const re=/\b(?:en|desde|hacia|para)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}(?:\s+(?:de|del|la|las|el|los)\s+[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,}){0,2})/g;
  let m;
  const skip=/^(Instagram|TikTok|Facebook|WhatsApp|YouTube|LinkedIn|Twitter|Prompta|Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo|Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre)$/i;
  while((m=re.exec(raw))){
    const c=tidy(m[1]);
    if(skip.test(c))continue;
    return c;
  }
  return '';
}
function findDeadline(raw){
  const m=raw.match(/\b(?:antes del?|para el|hasta el|entrega el|plazo[^.,;]{0,10})\s+([^.,;]{3,40})/i);
  if(m)return tidy(m[1]);
  const alt=raw.match(/\b(hoy|mañana|pasado mañana|esta semana|la próxima semana|fin de mes)\b/i);
  return alt?tidy(alt[1]):'';
}
function findBrand(raw){
  const m=raw.match(/\b(?:marca|negocio|tienda|empresa)\s+(?:llamada|de nombre|:)?\s*([A-ZÁÉÍÓÚÑ][\wáéíóúñ]{2,})/);
  return m?tidy(m[1]):'';
}
function findRole(raw){
  const m=raw.match(/\b(?:act[uú]a|act[uú]e|eres|seas)\s+como\s+(?:un|una)?\s*([^.,;]{3,70})/i);
  return m?tidy(m[1]):'';
}
function findGoal(text){
  const p=plain(text);
  if(/\b(vender|venta|vendas|venderlas|venderlos|vende)\b/.test(p))return 'vender';
  let m=p.match(/\b(?:conseguir|atraer|ganar)\s+(?:mas\s+)?(clientes|seguidores|ventas|suscriptores)\b/);
  if(m)return 'conseguir '+m[1];
  if(/\b(promocionar|promocion|publicitar|difundir|dar a conocer|lanzar)\b/.test(p))return 'dar a conocer';
  if(/\b(informar|comunicar|anunciar|avisar)\b/.test(p))return 'informar';
  if(/\b(ensenar|educar|explicar|aprender)\b/.test(p))return 'enseñar';
  if(/\bcomparar\b/.test(p))return 'comparar';
  if(/\b(convencer|persuadir)\b/.test(p))return 'convencer';
  if(/\bposicionar\b/.test(p))return 'posicionar';
  return '';
}
function findQuantity(raw){
  const low=plain(raw);
  const words={un:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10};
  const m=low.match(/\b(\d{1,2}|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(opciones|versiones|variantes|alternativas|propuestas|ejemplos|ideas|captions|publicaciones|articulos|correos|imagenes|logos|logotipos|pasos|preguntas|ejercicios)\b/);
  if(!m)return null;
  const n=words[m[1]]||parseInt(m[1],10);
  if(!n||n<1||n>20)return null;
  const unit=m[2];
  const generic=GENERIC_UNITS.indexOf(unit)>=0;
  if(n===1&&!generic)return null;
  return {n,unit,unitG:/(ejemplos|articulos|correos|pasos|ejercicios|captions|logos|logotipos)/.test(unit)?'m':'f'};
}
function findDeliverable(raw,category){
  const low=plain(raw);
  for(const d of DELIVERABLES){
    if(d.re.test(low))return {sing:d.sing,plural:d.plural,g:d.g,cat:d.cat};
  }
  const cat=category==='general'?'general':category;
  const fallback={images:{sing:'imagen',plural:'imágenes',g:'f'},writing:{sing:'texto',plural:'textos',g:'m'},learning:{sing:'explicación',plural:'explicaciones',g:'f'},work:{sing:'documento',plural:'documentos',g:'m'},general:{sing:'texto',plural:'textos',g:'m'}}[cat]||{sing:'texto',plural:'textos',g:'m'};
  return Object.assign({cat:cat},fallback);
}
function findTopic(raw,deliverable){
  const low=plain(raw);
  const m=low.match(/\b(?:sobre|acerca de|trata de|habla de)\s+([^.,;:]{3,60})/);
  let start,topic;
  if(m){
    start=m.index+m[0].length-m[1].length;
    topic=tidy(raw.substr(start,m[1].length));
  }else{
    const m2=low.match(/\bpara\s+((?:la|el|los|las|mi|mis|tu|tus|su|sus)\s+[^.,;:]{3,50})/);
    if(!m2)return '';
    start=m2.index+m2[0].length-m2[1].length;
    topic=tidy(raw.substr(start,m2[1].length));
  }
  if(wordCount(topic)<1)return '';
  if(/^(lunes|martes|miercoles|jueves|viernes|sabado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/.test(plain(topic)))return '';
  if(findChannel(topic))return '';
  if(deliverable&&plain(topic).indexOf(plain(deliverable.sing))===0)return '';
  return topic;
}
function findTone(raw){
  const low=plain(raw);
  const tones=[],avoid=[];
  TONE_LEX.forEach(([label,words])=>{
    for(const w of words){
      const re=new RegExp('(^|[^a-z0-9])'+w+'([^a-z0-9]|$)','g');
      let m,hit=false,neg=false;
      while((m=re.exec(low))){
        if(negatedAt(low,m.index+ (m[1]?m[1].length:0)))neg=true;else hit=true;
        if(re.lastIndex===m.index)re.lastIndex++;
      }
      if(hit&&tones.indexOf(label)<0)tones.push(label);
      else if(!hit&&neg&&avoid.indexOf(label)<0)avoid.push(label);
    }
  });
  return {tones,avoid};
}
function findConstraints(raw){
  const out=[];
  const add=s=>{
    const t=endDot(capFirst(tidy(s)));
    if(t&&plain(t).length>6&&out.map(plain).indexOf(plain(t))<0)out.push(t);
  };
  const low=plain(raw);
  /* Se busca sobre el texto sin tildes (misma longitud) y se recorta el
     segmento original para no perder mayúsculas ni acentos. */
  const each=(re,fn)=>{
    const rx=new RegExp(re.source,'g');
    let m;
    while((m=rx.exec(low))){
      const seg=raw.substr(m.index,m[0].length);
      fn(seg,m);
      if(rx.lastIndex===m.index)rx.lastIndex++;
    }
  };
  each(/\bno\s+(?:uses?|usar|incluyas?|incluir|menciones?|mencionar|pongas?|poner|hables?\s+de|escribas?|escribir|digas?|decir|repitas?)\s+[^.,;]{2,70}/,seg=>add(seg));
  each(/\bevita(?:r)?\s+[^.,;]{3,70}/,seg=>add(seg));
  each(/\bsin\s+(?:emojis?|hashtags?|exclamaciones?|signos|numeros|tecnicismos)/,seg=>add(seg));
  each(/\bsolo\s+(?:incluye|usa|menciona)\s+[^.,;]{3,60}/,seg=>add(seg));
  each(/\bno\s+(?:tan|muy)\s+[a-z]{3,20}/,seg=>add('Evita el tono '+seg.replace(/^no\s+(?:tan|muy)\s+/i,'')));
  return uniqueBy(out,plain).slice(0,5);
}
function unitWord(u){
  const map={linea:'línea',lineas:'líneas',palabra:'palabra',palabras:'palabras',caracter:'carácter',caracteres:'caracteres',parrafo:'párrafo',parrafos:'párrafos',oracion:'oración',oraciones:'oraciones',diapositiva:'diapositiva',diapositivas:'diapositivas',minuto:'minuto',minutos:'minutos',segundo:'segundo',segundos:'segundos'};
  return map[plain(u)]||plain(u);
}
function findShape(raw){
  const low=' '+plain(raw)+' ';
  const shape=[];
  const says=(re)=>re.test(low);
  const negSays=(re)=>new RegExp('(?:sin|no usar|sin usar|nada de|no incluyas?)\\s+'+re.source).test(low);
  if(says(/\btabla\b/)&&!negSays(/tabla/))shape.push('Presenta la información en una tabla.');
  else if(says(/\bvinetas?\b|\bbullets?\b|\blista\b/)&&!negSays(/lista|vinetas?/))shape.push('Usa una lista con viñetas.');
  if(says(/\bpasos?\b|\bprocedimiento\b/))shape.push('Ordénalo en pasos numerados.');
  if(says(/\bemojis?\b/)&&!negSays(/emojis?/))shape.push('Incluye emojis cuando aporten al mensaje.');
  if(says(/\bhashtags?\b/)&&!negSays(/hashtags?/))shape.push('Cierra con hashtags relevantes.');
  if((says(/\bcta\b/)||says(/llamado a la accion/))&&!shape.some(x=>/llamado/.test(x)))shape.push('Incluye un llamado a la acción final.');
  let length='';
  const UNITS='palabras?|caracteres?|lineas?|parrafos?|oraciones?|diapositivas?|minutos?|segundos?';
  let m=low.match(new RegExp('(?:maximo|max\\.?|hasta|no mas de)\\s+(\\d{1,4})\\s+('+UNITS+')'));
  if(m)length='Extensión: máximo '+m[1]+' '+unitWord(m[2])+'.';
  else{
    m=low.match(new RegExp('(\\d{1,4})\\s+('+UNITS+')'));
    if(m)length='Extensión: '+m[1]+' '+unitWord(m[2])+'.';
    else if(/\b(breve|corto|conciso)\b/.test(low))length='Extensión: breve.';
    else if(/\b(extenso|detallado|profundo|completo)\b/.test(low))length='Extensión: detallada.';
  }
  return {shape,length};
}
const REQUEST_START=/^(quiero|quisiera|necesito|me gustaria|me gustaria que|ayudame|ayuda me|busco|estoy buscando|hazme|haz|redacta|redactame|crea|creame|escribe|escribeme|disena|genera|elabora|explica|explicame|analiza|compara|resume|traduce|dame|prepara|arma|construye|desarrolla|haz un|haz una)\b/;
function extractFacts(raw,info){
  const out=[];
  const styleOnly=s=>{
    const p=plain(s);
    if(/^(?:un\s+)?(?:tono|estilo)\b/.test(p))return true;
    if(/^(?:no\s+tan|no\s+muy|que\s+no\s+sea|sin\s+ser|mas\s+que)\b/.test(p))return true;
    if(wordCount(s)>6)return false;
    const stop=['y','o','de','del','la','el','los','las','un','una','muy','tan','no','que','sea','suene','quede','tono','estilo','con','sin','para','en','al'];
    const words=p.replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(w=>w&&stop.indexOf(w)<0);
    return words.length>0&&words.every(w=>TONE_WORDS_RE.test(w));
  };
  sentences(raw).forEach(s=>{
    s.split(/,\s+|\s+y\s+/i).forEach(chunk=>{
      let c=tidy(chunk);
      if(c.length<8)return;
      const p=plain(c);
      if(REQUEST_START.test(p))return;
      if(/^(hola|buenas|hey|gracias|por favor|buenos dias|buenas tardes)\b/.test(p))return;
      if(/[?¿]/.test(c))return;
      if(/^(sin|evita|maximo|minimo|hasta|solo|unicamente)\b/.test(p))return;
      if(/^no\s+(?:uses?|incluyas?|menciones?|pongas?|hables|escribas|digas|repitas|sea|suene|quede)\b/.test(p))return;
      if(/\b(?:maximo|hasta)\s+\d+\s+(?:palabras?|lineas?|caracteres?|oraciones?)/.test(p))return;
      if(styleOnly(c))return;
      if(info.audience&&info.audience.length>=8&&p.indexOf(plain(info.audience))>=0)return;
      if(/^(te paso|te doy|aqui esta|te comparto|ten en cuenta|nota:|contexto:)/.test(p)){
        const idx=c.indexOf(':');
        if(idx>0){const rest=tidy(c.slice(idx+1));if(rest.length>8)out.push({text:rest})}
        return;
      }
      if(info.deliverable&&p.indexOf(plain(info.deliverable.sing))===0)return;
      let hits=0;
      if(info.product&&p.indexOf(plain(info.product))>=0)hits++;
      if(info.price&&p.indexOf(plain(info.price))>=0)hits++;
      if(info.place&&p.indexOf(plain(info.place))>=0)hits++;
      if(info.channel&&p.indexOf(plain(info.channel.label))>=0)hits++;
      if(hits>=2)return;
      if(wordCount(c)<3)return;
      out.push({text:c});
    });
  });
  return uniqueBy(out,x=>plain(x.text)).slice(0,6);
}
function detectCategory(text,chosen){
  if(chosen&&chosen!=='auto')return {category:chosen,confident:true};
  const low=' '+plain(text)+' ';
  const sets={
    images:['imagen','foto','ilustracion','logo','logotipo','portada','banner','poster','diseno grafico','render','mockup','estilo visual','dibujo','arte'],
    writing:['redacta','escribe','texto','articulo','blog','caption','copy','publicacion','post','correo','email','guion','newsletter','historia','descripcion','resena','mensaje'],
    learning:['explica','explicacion','aprende','aprender','estudia','estudio','investigacion','resumen','tesis','ensayo','curso','clase','compara','analisis','analiza','fuentes','bibliografia','examen'],
    work:['informe','propuesta','plan','proyecto','presentacion','diapositivas','estrategia','presupuesto','cliente','reunion','negocio','ventas','marketing','campana','proceso','manual','contrato','curriculum']
  };
  let best='general',score=0;
  Object.keys(sets).forEach(k=>{
    const n=sets[k].reduce((acc,w)=>acc+(low.indexOf(' '+w)>=0?1:0),0);
    if(n>score){score=n;best=k}
  });
  return {category:best,confident:score>0};
}
function findDomain(text){
  const low=plain(text);
  let best='',score=0;
  const isStudy = /(tesis|ensayo|resumen|estudio|investigacion|academico|monografia|clase|universidad|tarea escolar)/.test(low);
  const isOffice = /(informe|junta directiva|gerente|gerencia|reunion|acta|memorando|operaciones|recursos humanos|rrhh)/.test(low);

  DOMAINS.forEach(([name,words])=>{
    let n=words.reduce((acc,w)=>acc+(new RegExp('\\b'+w).test(low)?1:0),0);
    if(name==='gestión empresarial y oficina' && isOffice) n+=2;
    if(name==='educación e investigación' && isStudy) n+=2;
    if(n>score){score=n;best=name}
  });
  return best;
}

/* ---------- Análisis ---------- */
function article(del){return del.g==='f'?'la':'el'}
function indef(del){return del.g==='f'?'una':'un'}
function artPhrase(a){return article(a.deliverable)+' '+a.deliverable.sing+(a.product?' de '+a.product:'')}
function delPhrase(a){return (a.deliverable.g==='f'?'de la ':'del ')+a.deliverable.sing+(a.product?' de '+a.product:'')}

function analyze(text,chosen){
  const raw=String(text||'').trim();
  const sents=sentences(raw);
  const dc=detectCategory(raw,chosen);
  const info={
    raw,sents,category:dc.category,confident:dc.confident,domain:findDomain(raw),
    channel:null,audience:'',product:'',price:'',place:'',deadline:'',brand:'',topic:'',
    tones:[],avoidTones:[],constraints:[],facts:[],deliverable:null,quantity:null,
    explicitRole:'',goal:'',hasQuestionTask:false,shapes:[],lengthSpec:'',lengthNote:'',
    toneNote:'',language:'',extraFacts:[],extraConstraints:[],drop:[],variants:false
  };
  info.channel=findChannel(raw);
  info.audience=findAudience(raw);
  info.product=findProduct(raw);
  info.price=findPrice(raw);
  info.place=findPlace(raw);
  info.deadline=findDeadline(raw);
  info.brand=findBrand(raw);
  const tone=findTone(raw);
  info.tones=tone.tones;
  info.avoidTones=tone.avoid;
  info.constraints=findConstraints(raw);
  info.deliverable=findDeliverable(raw,info.category);
  if(info.category==='general'&&info.deliverable.cat!=='general')info.category=info.deliverable.cat;
  info.topic=findTopic(raw,info.deliverable);
  info.facts=extractFacts(raw,info);
  info.quantity=findQuantity(raw);
  info.explicitRole=findRole(raw);
  info.goal=findGoal(raw);
  const shape=findShape(raw);
  info.shapes=shape.shape;
  info.lengthSpec=shape.length;
  const first=sents[0]||'';
  info.hasQuestionTask=(first.length<220&&/[\?]/.test(first)&&/\b(que|cual|cuales|como|cuando|donde|quien|cuanto|cuanta|por que|para que)\b/.test(plain(first)))||/^\s*[¿]/.test(raw);
  return info;
}

/* ---------- Construcción de bloques ---------- */
function buildRole(a){
  if(a.explicitRole)return 'Actúa como '+a.explicitRole+'.';
  const dom=a.domain;
  if(a.category==='images')return 'Actúa como director de arte'+(dom?' especializado en '+dom:'')+'.';
  if(a.category==='writing')return 'Actúa como copywriter'+(dom?' especializado en '+dom:'')+'.';
  if(a.category==='learning')return 'Actúa como docente'+(dom?' especializado en '+dom:'')+'.';
  if(a.category==='work')return 'Actúa como consultor'+(dom?' de '+dom:'')+'.';
  if(dom)return 'Actúa como especialista en '+dom+'.';
  return '';
}
function buildTask(a){
  if(a.hasQuestionTask){
    let s='Responde la pregunta principal del texto con una explicación razonada';
    if(a.audience)s+=', pensada para '+a.audience;
    s+='. Usa solo los datos del contexto y señala lo que habría que verificar.';
    return s;
  }
  const verb={images:'Diseña',writing:'Redacta',learning:'Explica',work:'Elabora',general:'Desarrolla'}[a.category]||'Desarrolla';
  const del=a.deliverable||{sing:'texto',g:'m'};
  let head;
  if(a.quantity){
    const generic=GENERIC_UNITS.indexOf(a.quantity.unit)>=0;
    head=a.quantity.n+' '+a.quantity.unit+(generic?' de '+del.sing:'');
  }else{
    head=indef(del)+' '+del.sing;
  }
  if(a.product)head+=(a.category==='images'?' de ':' sobre ')+a.product;
  else if(a.topic)head+=' sobre '+a.topic;
  let s=verb+' '+head;
  if(a.channel)s+=' para '+a.channel.inPhrase;
  if(a.audience)s+=', pensado para '+lowerFirst(firstClause(a.audience));
  s+='.';
  if(a.goal)s+=' El objetivo es '+lowerFirst(tidy(a.goal).replace(/\.$/,''))+'.';
  if(a.variants)s+=' Entrega varias versiones para comparar.';
  s+=' Usa solo los datos del contexto y no añadas hechos que no aparezcan allí.';
  return s;
}
function buildContext(a){
  const out=[],seen=[];
  const blocked=t=>a.drop.some(d=>d&&plain(t).indexOf(plain(d))>=0);
  const push=(label,text)=>{
    if(!text)return;
    if(blocked(text))return;
    const t=endDot(text);
    if(!t)return;
    const p=plain(t).replace(/\.$/,'');
    if(seen.indexOf(p)>=0)return;
    for(const s of seen){if(s.length>10&&s.indexOf(p)>=0)return}
    seen.push(p);
    out.push(label?'• '+label+': '+t:'• '+t);
  };
  if(a.product)push('Producto',a.product);
  if(a.price)push('Precio',a.price);
  if(a.audience)push('Público',a.audience);
  if(a.channel)push('Canal',a.channel.label);
  if(a.place)push('Lugar',a.place);
  if(a.deadline)push('Plazo',a.deadline);
  if(a.brand)push('Marca',a.brand);
  a.extraFacts.forEach(f=>push(f.label,f.text));
  a.facts.forEach(f=>push('',f.text));
  return out.slice(0,8);
}
function buildTone(a){
  const parts=[];
  if(a.toneNote)parts.push('Tono '+lowerFirst(tidy(a.toneNote).replace(/\.$/,''))+'.');
  else if(a.tones.length)parts.push('Tono '+joinList(a.tones)+'.');
  if(a.avoidTones.length)parts.push('Evita el tono '+joinList(a.avoidTones)+'.');
  if(a.audience)parts.push('Escribe para este público: '+lowerFirst(firstClause(a.audience))+'.');
  if(!parts.length)return '';
  parts.push('Mantén el mismo registro de principio a fin.');
  return parts.join(' ');
}
function buildFormat(a){
  const parts=[];
  const shapes=a.shapes.slice();
  if(!shapes.length){
    if(a.hasQuestionTask)shapes.push(SHAPES.respuesta);
    else{
      const key=a.deliverable?a.deliverable.sing:'texto';
      shapes.push(SHAPES[key]||SHAPES.texto);
    }
  }
  parts.push(...shapes);
  if(a.lengthNote)parts.push('Extensión: '+tidy(a.lengthNote)+'.');
  else if(a.lengthSpec)parts.push(a.lengthSpec);
  if(a.channel&&a.channel.social&&!parts.some(x=>/llamado a la acción/.test(x)))parts.push('Incluye un gancho en la primera línea y un llamado a la acción al final.');
  return uniqueBy(parts,plain).join(' ');
}
function buildConstraints(a){
  const out=['No inventes datos, cifras, marcas, fechas ni fuentes: usa solo la información del contexto.'];
  a.constraints.concat(a.extraConstraints).forEach(c=>{
    if(!c)return;
    if(a.avoidTones.length&&/^evita el tono\b/i.test(c))return;
    out.push(endDot(c));
  });
  if(a.language)out.push('Escribe en '+a.language+'.');
  else out.push('Escribe en español y conserva los nombres propios tal como aparecen.');
  out.push('Entrega solo el contenido pedido, sin explicar el proceso ni añadir notas.');
  return uniqueBy(out,plain);
}
function buildPrompt(a){
  const blocks=[];
  const role=buildRole(a);
  if(role)blocks.push({key:'rol',label:BLOCK_LABELS.rol,lines:[role]});
  blocks.push({key:'tarea',label:BLOCK_LABELS.tarea,lines:[buildTask(a)]});
  const ctx=buildContext(a);
  if(ctx.length)blocks.push({key:'contexto',label:BLOCK_LABELS.contexto,lines:ctx});
  const tone=buildTone(a);
  if(tone)blocks.push({key:'tono',label:BLOCK_LABELS.tono,lines:[tone]});
  const fmt=buildFormat(a);
  if(fmt)blocks.push({key:'formato',label:BLOCK_LABELS.formato,lines:[fmt]});
  blocks.push({key:'restricciones',label:BLOCK_LABELS.restricciones,lines:buildConstraints(a)});
  return blocks;
}

/* ---------- Preguntas de aclaración ---------- */
function isCommercial(a){
  if(a.category==='learning')return false;
  if(a.domain==='educación')return false;
  const p=plain(a.raw);
  if(/tesis|ensayo|resumen|estudio|investigacion|academico|monografia|clase|universidad|colegio|examen|tarea escolar/.test(p))return false;
  return /(vender|venta|precio|producto|tienda|oferta|promocion|catalogo|servicio)/.test(p);
}
function missingData(a){
  const p=plain(a.raw),miss=[];
  if(!isCommercial(a))return miss;
  if(!a.price)miss.push('precio');
  if(a.product&&!/presentacion|tamano|modelo|color|material|medida|empaque|talla/.test(p))miss.push('presentación');
  if(!/envio|entrega|domicilio|recoger|despacho/.test(p))miss.push('envío');
  if(!/garantia|cambio|devolucion/.test(p))miss.push('garantía');
  return miss.slice(0,3);
}
function buildQuestions(a,level){
  const count=level==='guided'?4:8;
  const pool=[],used=new Set();
  const add=(key,slot,label,text)=>{
    if(!text||used.has(key))return;
    const t=tidy(text);
    if(!t)return;
    used.add(key);
    pool.push({key,slot,label,text:t});
  };
  const D=artPhrase(a);
  const P=a.product?' de '+a.product:'';
  if(!a.goal){
    if(a.category==='learning')add('objetivo','tarea','Objetivo','¿Qué debe poder explicar o resolver quien lea '+D+' al terminar?');
    else if(a.category==='work')add('objetivo','tarea','Objetivo','¿Qué decisión debe permitir '+D+' al leerlo?');
    else if(a.category==='images')add('objetivo','tarea','Objetivo','¿Para qué se va a usar '+D+' (una campaña, una publicación o la identidad de la marca)?');
    else add('objetivo','tarea','Objetivo','¿Cuál es el objetivo principal '+delPhrase(a)+': vender, informar, enseñar o conseguir seguidores?');
  }
  if(!a.audience){
    const who=a.category==='work'?'¿Quién va a leer '+D+' y qué sabe ya del tema?'
      :a.category==='learning'?'¿Quién va a estudiar '+D+' y qué nivel previo tiene?'
      :a.category==='images'?'¿A quién debe atraer '+D+' y qué debe transmitir?'
      :'¿A quién está dirigido '+D+' (edad, intereses o tipo de cliente)?';
    add('publico','contexto','Público',who);
  }
  const miss=(a.category==='writing'||a.category==='general')?missingData(a):[];
  if(miss.length)add('datos','contexto','Datos','¿Qué datos de '+joinList(miss)+' debe incluir '+D+'?');
  else if(a.category==='work')add('datos','contexto','Datos','¿Qué cifras o comparaciones debe incluir '+D+' (periodo, metas, variaciones)?');
  else if(a.category==='learning')add('datos','contexto','Datos','¿Qué datos, fuentes o ejemplos concretos debe incluir '+D+'?');
  else if(a.category==='images')add('datos','contexto','Datos','¿Qué elementos deben aparecer en '+D+' y cuáles no?');
  else if(!a.facts.length&&!a.product)add('datos','contexto','Datos','¿Qué datos concretos sobre el tema debe incluir '+D+'?');
  if(!a.tones.length&&!a.toneNote)add('tono','tono','Tono','¿Qué tono debe tener '+D+': formal, cercano, técnico o informal?');
  if(!a.lengthSpec&&!a.lengthNote)add('extension','formato','Extensión','¿Qué extensión máxima debe tener '+D+' (palabras, líneas o diapositivas)?');
  if(!a.constraints.length)add('restricciones','restricciones','Restricción','¿Qué debe evitar '+D+' (promesas, palabras concretas o temas sensibles)?');
  if(!a.channel){
    const where=a.category==='work'?'¿Se entrega como documento, presentación o correo?'
      :a.category==='learning'?'¿Es para clase presencial, guía escrita o material de estudio?'
      :a.category==='images'?'¿Dónde se va a publicar '+D+' (redes, catálogo, web o impresión)?'
      :'¿Dónde se va a usar '+D+' (Instagram, un correo, un documento o una página web)?';
    add('canal','contexto','Canal',where);
  }
  if(!a.deadline)add('plazo','contexto','Plazo','¿Para cuándo lo necesitas y qué fecha o vigencia debe mencionar '+D+'?');
  if(!a.brand)add('marca','contexto','Marca','¿Hay alguna marca, nombre o identidad que deba mantenerse tal cual?');
  if(a.category==='learning')add('fuentes','restricciones','Fuentes','¿Qué fuentes o nivel de rigor se exige: citas, bibliografía o datos verificables?');
  add('variantes','tarea','Variantes','¿Quieres una sola versión final o varias para comparar?');
  const fallbacks=[
    ['detalle','contexto','Detalle','¿Qué detalle'+P+' no puede faltar en '+D+'?'],
    ['evitar','restricciones','Evitar','¿Qué error o cliché'+(a.product?' al hablar de '+a.product:'')+' quieres evitar?'],
    ['condiciones','contexto','Condición','¿Hay alguna condición real'+P+' (disponibilidad, requisitos, límites) que deba reflejarse?'],
    ['revision','contexto','Revisión','¿Quién va a revisar '+D+' antes de usarlo?'],
    ['palabra','restricciones','Texto fijo','¿Qué palabra o frase exacta debe aparecer tal cual?'],
    ['parte','formato','Prioridad','¿Qué parte '+delPhrase(a)+' importa más: el inicio, el cierre o los datos?'],
    ['uso','contexto','Uso','¿Qué uso le vas a dar a '+D+' después?'],
    ['diferenciar','contexto','Diferenciación','¿Qué debe diferenciar '+D+' de lo que ya existe sobre el tema?']
  ];
  for(const f of fallbacks){
    if(pool.length>=count)break;
    add(f[0],f[1],f[2],f[3]);
  }
  return pool.slice(0,count);
}

/* ---------- Integración de respuestas ---------- */
function cleanAnswer(value){
  if(value==null)return '';
  const t=tidy(String(value)).replace(/^["'«»]+|["'«»]+$/g,'');
  if(!t)return '';
  if(/^__DONTKNOW__$/.test(t))return '';
  return t.length>600?t.slice(0,600):t;
}
function cloneAnalysis(a){
  return Object.assign({},a,{
    tones:a.tones.slice(),avoidTones:a.avoidTones.slice(),constraints:a.constraints.slice(),
    facts:a.facts.map(f=>Object.assign({},f)),extraFacts:a.extraFacts.map(f=>Object.assign({},f)),
    extraConstraints:a.extraConstraints.slice(),shapes:a.shapes.slice(),drop:a.drop.slice()
  });
}
function labelFor(text,fallback){
  const p=plain(text);
  if(/garantia|cambio|devolucion/.test(p))return 'Garantía';
  if(/envio|entrega|domicilio|despacho/.test(p))return 'Envío';
  if(/precio|cuesta|vale|cop|pesos|dolares/.test(p))return 'Precio';
  if(/presentacion|tamano|color|material|talla|modelo/.test(p))return 'Presentación';
  if(/fecha|plazo|antes del|vence/.test(p))return 'Plazo';
  if(/marca|nombre/.test(p))return 'Marca';
  if(/publico|cliente|audiencia|joven|adulto|edad/.test(p))return 'Público';
  return fallback;
}
function mergeAnswers(base,qs,answers){
  const a=cloneAnalysis(base);
  (qs||[]).forEach((q,i)=>{
    const ans=cleanAnswer((answers||[])[i]);
    if(!ans)return;
    switch(q.key){
      case 'objetivo':
        a.goal=ans.replace(/^que\s+/i,'').replace(/\.$/,'');
        a.extraFacts.push({label:'Objetivo',text:ans});
        break;
      case 'cantidad':{
        const q2=findQuantity(ans);
        if(q2)a.quantity=q2;
        a.extraFacts.push({label:'Cantidad',text:ans});
        break;
      }
      case 'publico':
        a.audience=tidy(ans).replace(/^(?:a|al|para|dirigido a|dirigida a)\s+/i,'');
        break;
      case 'canal':{
        const c=findChannel(ans);
        a.channel=c||{label:tidy(ans),inPhrase:tidy(ans),social:false};
        a.extraFacts.push({label:'Canal',text:ans});
        break;
      }
      case 'tono':
        a.toneNote=ans;
        break;
      case 'extension':
        a.lengthNote=ans;
        break;
      case 'restricciones':
        a.extraConstraints.push(ans);
        break;
      case 'fuentes':
        a.extraConstraints.push('Fuentes: '+ans);
        break;
      case 'variantes':
        if(/^s[ií]|varias|varios|opciones|compara/i.test(ans))a.variants=true;
        a.extraFacts.push({label:'Variantes',text:ans});
        break;
      case 'plazo':
        a.extraFacts.push({label:'Plazo',text:ans});
        break;
      case 'marca':
        a.extraFacts.push({label:'Marca',text:ans});
        break;
      default:
        a.extraFacts.push({label:labelFor(ans,q.label||'Detalle'),text:ans});
    }
  });
  return a;
}

/* ---------- Ajustes locales ---------- */
function applyRefine(base,note){
  const a=cloneAnalysis(base);
  const p=plain(note);
  let matched=false;
  const dropMatch=note.match(/\b(?:quita|quitar|elimina|eliminar|borra|borrar|saca|sacar)\s+(?:la|el|las|los)?\s*([^.,;]{2,60})/i);
  if(dropMatch){
    let term=tidy(dropMatch[1])
      .replace(/^(?:la|las|el|los)?\s*(?:palabra|palabras|término|termino|frase|texto)\s*/i,'')
      .replace(/^["'«»“”]|["'«»“”]$/g,'');
    term=tidy(term)||tidy(dropMatch[1]);
    const hit=x=>plain(x).indexOf(plain(term))>=0;
    a.drop.push(term);
    a.facts=a.facts.filter(f=>!hit(f.text));
    a.extraFacts=a.extraFacts.filter(f=>!hit(f.text));
    a.constraints=a.constraints.filter(c=>!hit(c));
    a.extraConstraints=a.extraConstraints.filter(c=>!hit(c));
    matched=true;
  }
  if(/(mas corto|mas breve|mas conciso|menos palabras|acorta|reduce|resume)/.test(p)){
    a.lengthNote='la mitad de lo indicado, sin perder los datos del contexto';
    matched=true;
  }else if(/(mas largo|mas extenso|mas detalle|amplia|desarrolla mas)/.test(p)){
    a.lengthNote='más desarrollada, con un ejemplo o detalle adicional por idea';
    matched=true;
  }
  const toneTo=note.match(/(?:cambia|cambiar|pon|poner)\s+(?:el\s+)?(?:tono|estilo)\s+(?:a|en)\s+([^.,;]{2,60})/i);
  if(toneTo){
    a.toneNote=tidy(toneTo[1]);
    matched=true;
  }else{
    const toneMore=p.match(/(?:tono|estilo)[^.,;]{0,20}?(mas|menos)\s+(formal|informal|tecnico|juvenil|cercano|serio|divertido|elegante|directo|calido|profesional|sencillo)/);
    if(toneMore){
      const adj={tecnico:'técnico',calido:'cálido'}[toneMore[2]]||toneMore[2];
      a.toneNote=(toneMore[1]==='menos'?'menos ':'más ')+adj;
      matched=true;
    }
  }
  const addMatch=p.match(/\b(?:anade|anadir|agrega|agregar|incluye|incluir|sumale|sumar)\s+(?:que\s+)?[^.;]{3,140}/);
  if(addMatch){
    const seg=note.substr(addMatch.index,addMatch[0].length);
    const content=tidy(seg.replace(/^\S+\s+(?:que\s+)?/i,''));
    if(content&&!/^(?:un|una|unos|unas)?\s*(?:bloque|seccion)/.test(plain(content))){
      a.extraFacts.push({label:'Añadido',text:content});
      matched=true;
    }
  }
  const lang=p.match(/\b(?:en|al)\s+(ingles|portugues|frances|aleman|italiano)\b/);
  if(lang){
    a.language={ingles:'inglés',portugues:'portugués',frances:'francés',aleman:'alemán',italiano:'italiano'}[lang[1]];
    matched=true;
  }
  const noBit=p.match(/\b(?:sin|no uses|evita)\s+(emojis?|hashtags?|exclamaciones?|signos de exclamacion)/);
  if(noBit){
    a.extraConstraints.push('Sin '+noBit[1]);
    a.shapes=a.shapes.filter(x=>!/emojis|hashtags/i.test(x));
    matched=true;
  }
  if(/\b(?:con|usa|incluye)\s+emojis?\b/.test(p)&&!noBit){
    if(!a.shapes.some(x=>/emojis/i.test(x)))a.shapes.push('Incluye emojis cuando aporten al mensaje.');
    matched=true;
  }
  if(/(mas opciones|otra opcion|varias opciones|dos versiones|tres versiones)/.test(p)){
    a.variants=true;
    if(!a.quantity)a.quantity={n:3,unit:'versiones',unitG:'f'};
    matched=true;
  }
  if(!matched)a.extraConstraints.push('Ajuste solicitado: '+tidy(note));
  return {analysis:a,matched};
}

/* ---------- Composición y utilidades compartidas ---------- */
function blockBody(block){return (block.lines||[]).join('\n').replace(/\s+$/,'').replace(/^\n+/,'')}
function composeBlocks(blocks){
  return (blocks||[]).map(block=>{
    const body=blockBody(block);
    if(!block.key)return body;
    const label=BLOCK_LABELS[block.key]||block.label||'';
    if(!body)return label+':';
    const lines=body.split('\n');
    const first=lines[0];
    const rest=lines.slice(1).join('\n').replace(/\s+$/,'');
    if(/^([•\-*]|\d+[.)])\s*/.test(first))return label+':\n'+body;
    return label+': '+first+(rest.trim()?'\n'+rest:'');
  }).join('\n\n');
}
/* ===== MOTOR FIN ===== */

/* ==========================================================================
   CONFIGURACIÓN Y CLIENTE DE PROVEEDORES DE IA (Groq, OpenRouter, DeepSeek)
   ========================================================================== */
const PROVIDERS = {
  groq: {
    name: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'qwen/qwen3.8-27b',
    models: ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'allam-2-7b', 'llama-3.3-70b-versatile'],
    helpUrl: 'https://console.groq.com/keys',
    helpText: 'Obtén tu clave gratis en console.groq.com/keys'
  },
  openrouter: {
    name: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    models: ['meta-llama/llama-3.3-70b-instruct', 'deepseek/deepseek-chat', 'google/gemini-2.0-flash-exp:free'],
    headers: {
      'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : '',
      'X-Title': 'Prompta'
    },
    helpUrl: 'https://openrouter.ai/keys',
    helpText: 'Obtén tu clave en openrouter.ai/keys'
  },
  deepseek: {
    name: 'DeepSeek',
    url: 'https://api.deepseek.com/chat/completions',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    helpUrl: 'https://platform.deepseek.com/api_keys',
    helpText: 'Obtén tu clave en platform.deepseek.com/api_keys'
  }
};

function getConfig() {
  const globalCfg = (typeof window !== 'undefined' && window.PROMPTA_CONFIG) || {};
  let stored = null;
  try {
    const raw = localStorage.getItem('prompta_api_config');
    if (raw) stored = JSON.parse(raw);
  } catch (_) {}

  const provider = (stored && stored.provider) || globalCfg.provider || 'groq';
  const meta = PROVIDERS[provider] || PROVIDERS.groq;
  const apiKey = (stored && stored.apiKey !== undefined ? stored.apiKey : (globalCfg.apiKey || '')).trim();
  const model = (stored && stored.model) || globalCfg.model || meta.defaultModel;
  const url = (stored && stored.baseUrl) || globalCfg.baseUrl || meta.url;

  return { provider, apiKey, model, url, meta };
}

function saveConfig(cfg) {
  try {
    localStorage.setItem('prompta_api_config', JSON.stringify(cfg));
  } catch (_) {}
  updateApiBadge();
}

function isModelReady() {
  const cfg = getConfig();
  if (cfg.url && (cfg.url.includes('api/generate.php') || cfg.url.endsWith('generate.php'))) return true;
  return Boolean(cfg.apiKey && cfg.apiKey.length > 5 && !cfg.apiKey.includes('TU_API_KEY'));
}

async function runModel(prompt, maxTokens = 1500) {
  const cfg = getConfig();
  if (!isModelReady()) {
    throw Object.assign(new Error('Falta configurar la clave de API en config.js o en Configurar API.'), { code: 'E_NO_KEY' });
  }

  const isProxy = Boolean(cfg.url && (cfg.url.includes('api/generate.php') || cfg.url.endsWith('generate.php')));
  const headers = {
    'Content-Type': 'application/json'
  };
  if (!isProxy && cfg.apiKey) {
    headers['Authorization'] = 'Bearer ' + cfg.apiKey;
  }
  if (!isProxy && cfg.meta && cfg.meta.headers) {
    Object.assign(headers, cfg.meta.headers);
  }

  state.controller = new AbortController();

  let response;
  try {
    response = await fetch(cfg.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          {
            role: 'system',
            content: 'Eres especialista senior en ingeniería de prompts. Tu función es estructurar y optimizar prompts para otras IAs en español. Tienes terminantemente prohibido asumir variables comerciales (precios, envíos, garantías) en solicitudes académicas, educativas o administrativas. Respeta siempre el dominio real del usuario y elimina toda fricción o preguntas artificiales innecesarias.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: maxTokens
      }),
      signal: state.controller.signal
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw err;
    }
    throw new Error('Error de red al conectar con ' + cfg.meta.name + ': ' + (err.message || 'Verifica tu conexión.'));
  } finally {
    state.controller = null;
  }

  if (!response.ok) {
    let errDetail = '';
    try {
      const errJson = await response.json();
      errDetail = (errJson && errJson.error && errJson.error.message) || (errJson && errJson.message) || JSON.stringify(errJson);
    } catch (_) {
      errDetail = 'HTTP ' + response.status + ' ' + response.statusText;
    }

    if (response.status === 401) {
      throw Object.assign(new Error('Clave de API no válida para ' + cfg.meta.name + '. Verifica tu clave en config.js o en Configurar API.'), { code: 'E_UNAUTHORIZED' });
    }
    if (response.status === 429) {
      throw Object.assign(new Error('Límite de peticiones excedido en ' + cfg.meta.name + '. Espera un momento y vuelve a intentarlo.'), { code: 'E_RATE_LIMIT' });
    }
    throw new Error('Error en ' + cfg.meta.name + ' (' + response.status + '): ' + errDetail);
  }

  const data = await response.json();
  const choice = data.choices && data.choices[0];
  if (!choice || !choice.message) {
    throw new Error('Respuesta vacía del servicio de ' + cfg.meta.name + '.');
  }

  return {
    text: choice.message.content || '',
    stopReason: choice.finish_reason || 'stop'
  };
}

/* ==========================================================================
   PROMPTS PARA LA IA Y NORMALIZADORES DE SALIDA
   ========================================================================== */
function structuredPrompt() {
  return `Eres especialista senior en ingeniería de prompts. Tu única tarea es convertir el texto crudo que aparece entre delimitadores en UN PROMPT ESTRUCTURADO para otra IA. No respondas la solicitud del texto, no la ejecutes y no entregues el resultado que la persona busca.

REGLAS DE DOMINIO Y NEUTRALIDAD:
- Si el encargo es académico, educativo o de investigación (tesis, ensayo, resumen, marco teórico, clase), el Rol y Tarea deben ser de nivel académico/científico. NUNCA apliques tono comercial ni inventes precios, ventas, envíos o garantías.
- Si el encargo es de oficina o trabajo administrativo, enfócate en rigor, claridad y decisiones operativas sin jerga de marketing ni ventas.
- Solo si el encargo es explícitamente de marketing o ventas, aplica técnicas comerciales.
- No inventes datos que no aparezcan en el texto crudo.

FORMATO OBLIGATORIO:
Devuelve estos encabezados, en este orden, cada uno en su propia línea, escritos tal cual y terminados en dos puntos. No los numeres, no añadas preámbulo, cierre, comentarios, viñetas de nivel superior ni secciones nuevas:
Rol:
Tarea:
Contexto:
Tono y estilo:
Formato de salida:
Restricciones y límites:

QUÉ ESCRIBIR EN CADA BLOQUE:
- Rol: el perfil profesional desde el que debe pensar la otra IA, derivado del tipo de encargo (ej. «Actúa como copywriter especializado en moda urbana»). Escríbelo como instrucción directa («Actúa como…»).
- Tarea: empieza con un verbo de acción, nombra el entregable exacto e indica cantidad si aplica. Si el texto contiene preguntas, la Tarea pide responderlas; no las respondas tú.
- Contexto: solo hechos presentes en el texto crudo, en viñetas con «•», agrupados por asunto. No inventes detalles, precios ni condiciones que no aparezcan.
- Tono y estilo: registro, nivel de formalidad y tono de voz adecuados al público y al canal. Si el texto especifica un tono, respétalo estrictamente.
- Formato de salida: estructura física del entregable (secciones, párrafos, viñetas, tabla, longitud máxima).
- Restricciones y límites: reglas negativas explícitas (lo que NO debe hacer, palabras prohibidas, límites de extensión, advertencia de no inventar datos).

Escribe en español con redacción impecable y precisa.

<TEXTO_CRUDO>
` + state.idea + `
</TEXTO_CRUDO>` + (state.activeTemplate ? `\n\n<PLANTILLA_APLICADA>\nNombre: ` + state.activeTemplate.name + `\nContexto a incluir en Contexto:\n` + state.activeTemplate.context + `\nTono a incluir en Tono y estilo:\n` + state.activeTemplate.tone + (state.activeTemplate.role ? `\nRol sugerido: ` + state.activeTemplate.role : '') + `\nREGLA: Incorpora obligatoriamente este contexto y tono en los bloques correspondientes.\n</PLANTILLA_APLICADA>` : '');
}

function contextualQuestionPrompt(count) {
  const blockFocus = state.level === 'guided'
    ? 'Prioriza solo los 1 a 3 vacíos más indispensables entre: Tarea (objetivo real y entregable), Contexto (metodología, fuentes o datos clave) y Formato (extensión o estructura).'
    : 'Cubre los aspectos más relevantes sin saturar: Tarea, Contexto (hechos, metodología o fuentes), Formato y Restricciones principales.';

  return `Tu única tarea es formular preguntas de aclaración estrictamente necesarias (entre 1 y ` + count + ` preguntas, MÁXIMO ` + count + `) para mejorar un prompt que una persona redactó en lenguaje natural.

` + blockFocus + `

REGLAS CRÍTICAS OBLIGATORIAS:
- PREGUNTAS DINÁMICAS Y SIN RELLENO: No fuerces preguntas artificiales. Si la solicitud inicial ya es clara y detallada, formula únicamente 1 o 2 preguntas indispensables. NUNCA inventes preguntas forzadas ni de relleno sólo para cumplir una cuota.
- REGLA DE DOMINIO ACADÉMICO / OFICINA / PERSONAL: Si la solicitud es académica, investigativa, de estudio (tesis, ensayo, resumen, informe académico, clase) o de oficina/personal, ESTÁ ESTRICTAMENTE PROHIBIDO preguntar por precios, ventas, métodos de envío, entrega, compras o garantías comerciales. Pregunta exclusivamente por objetivos de aprendizaje, metodología, fuentes, enfoque conceptual o público lector.
- Si la solicitud es explícitamente comercial o de ventas, enfócate en la propuesta de valor, público objetivo y canal de comunicación.
- No preguntes sobre inteligencia artificial, modelos ni tokens.
- Redacta cada pregunta en segunda persona singular («¿A qué público va dirigido?», «¿Qué fuentes o metodología debes seguir?»).

FORMATO OBLIGATORIO DE RESPUESTA:
Devuelve ÚNICAMENTE un objeto JSON válido con esta forma exacta, sin texto antes ni después, sin explicaciones ni markdown:
{"questions":["Pregunta 1","Pregunta 2",...]}

<SOLICITUD>
` + state.idea + `
</SOLICITUD>`;
}

function finalPromptRequest() {
  const pairs = state.questions.map((q, i) => ({
    pregunta: typeof q === 'string' ? q : (q && q.text ? q.text : ''),
    respuesta: state.answers[i] || 'Sin respuesta: no asumir ni inventar este dato.'
  }));

  return `Eres especialista en ingeniería de prompts. Transforma la solicitud original y las aclaraciones contestadas en UN PROMPT FINAL, completo, coherente y listo para copiar en otra IA. No respondas ni ejecutes la solicitud de fondo. Entrega solo el prompt final, sin explicaciones.

FORMATO OBLIGATORIO:
Usa estos encabezados, en este orden, cada uno en su propia línea, sin numerar y sin anidar secciones nuevas:
Rol:
Tarea:
Contexto:
Tono y estilo:
Formato de salida:
Restricciones y límites:

CONTENIDO DE CADA BLOQUE:
- Rol: perfil profesional desde el que debe pensar la otra IA.
- Tarea: verbo de acción, entregable exacto y cantidad si aplica.
- Contexto: los hechos ciertos de la solicitud y de las aclaraciones, en viñetas con «•», agrupados por asunto. Integra cada respuesta dentro del bloque correspondiente; no pegues la lista de preguntas.
- Tono y estilo: registro y público confirmado en las aclaraciones.
- Formato de salida: estructura física del entregable, extensión y elementos obligatorios.
- Restricciones y límites: prohibiciones, límites y advertencia de no inventar datos.

<SOLICITUD_ORIGINAL>
` + state.idea + `
</SOLICITUD_ORIGINAL>

<ACLARACIONES>
` + JSON.stringify(pairs, null, 2) + `
</ACLARACIONES>` + (state.activeTemplate ? `\n\n<PLANTILLA_APLICADA>\nNombre: ` + state.activeTemplate.name + `\nContexto a incluir en Contexto:\n` + state.activeTemplate.context + `\nTono a incluir en Tono y estilo:\n` + state.activeTemplate.tone + (state.activeTemplate.role ? `\nRol sugerido: ` + state.activeTemplate.role : '') + `\nREGLA: Incorpora obligatoriamente este contexto y tono en los bloques correspondientes.\n</PLANTILLA_APLICADA>` : '');
}

function parseQuestions(text, count) {
  let raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let list = null;
  try {
    const val = JSON.parse(raw);
    list = Array.isArray(val) ? val : (val && val.questions);
  } catch (_) {
    const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try {
        const val = JSON.parse(raw.slice(a, b + 1));
        list = Array.isArray(val) ? val : (val && val.questions);
      } catch (__) {}
    }
  }

  // Fallback resiliente por si la IA devolvió viñetas o líneas numeradas
  if (!Array.isArray(list) || !list.length) {
    const lines = raw.split('\n')
      .map(l => l.replace(/^\s*(?:\d+[.)]|\*|-|•)\s*/, '').trim())
      .filter(l => l.endsWith('?') || l.startsWith('¿') || l.length > 10);
    if (lines.length >= 2) {
      list = lines.slice(0, count);
    }
  }

  if (!Array.isArray(list)) throw new Error('No se pudieron preparar las preguntas con la IA. Vuelve a intentarlo.');
  const questions = list.map(x => typeof x === 'string' ? x : (x && x.question ? x.question : '')).map(x => x.trim()).filter(Boolean);
  return questions.slice(0, count);
}

const BLOCK_ALIASES = {
  rol: ['rol', 'rol o persona', 'persona', 'rol y persona', 'perfil', 'perfil profesional'],
  tarea: ['tarea', 'tarea u objetivo', 'objetivo', 'encargo', 'mision', 'instruccion'],
  contexto: ['contexto', 'contexto e informacion base', 'informacion base', 'datos', 'datos de contexto', 'contexto y datos', 'antecedentes', 'informacion del producto'],
  tono: ['tono y estilo', 'tono', 'estilo', 'tono de voz', 'voz y tono', 'estilo y tono', 'tono, estilo y publico', 'tono y publico', 'estilo y publico'],
  formato: ['formato de salida', 'formato', 'salida', 'formato del resultado', 'estructura de salida', 'formato y estructura', 'formato y restricciones', 'formato de salida y restricciones', 'formato y limites', 'formato de respuesta'],
  restricciones: ['restricciones y limites', 'restricciones', 'limites', 'reglas', 'condiciones', 'restricciones y reglas', 'reglas y restricciones', 'condiciones y restricciones', 'lo que debe evitar']
};
const aliasIndex = (() => {
  const map = new Map();
  Object.keys(BLOCK_ALIASES).forEach(k => BLOCK_ALIASES[k].forEach(a => map.set(a, k)));
  return map;
})();

function stripAccentsStr(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function cleanHeadingName(value) {
  return stripAccentsStr(value).toLowerCase().replace(/[`*_#>]/g, '').replace(/^\d+[.)]\s*/, '').replace(/\s+/g, ' ').replace(/^[.:;,\-–—]+/, '').replace(/[.:;,]+$/, '').trim();
}
function matchHeading(line) {
  let text = String(line || '').trim();
  if (!text || /^```/.test(text)) return null;
  const match = text.match(/^#{1,6}\s*(.*?)(?::|$)/) || text.match(/^(?:[-•*+]|\d+[.)])\s*(.*?)(?::|$)/) || text.match(/^(.*?):/);
  if (match) {
    const rawHead = cleanHeadingName(match[1]);
    if (aliasIndex.has(rawHead)) {
      const rest = text.slice(match[0].length).trim();
      return { key: aliasIndex.get(rawHead), rest };
    }
  }
  return null;
}

function normalizePrompt(raw) {
  const text = String(raw || '').replace(/\r\n?/g, '\n');
  const groups = new Map();
  let current = null;
  text.split('\n').forEach(rawLine => {
    const line = rawLine.replace(/\t/g, ' ').replace(/[ \t]+$/, '');
    if (/^\s*```/.test(line)) return;
    if (/^\s*<\/?(TEXTO_CRUDO|prompt|SOLICITUD|SOLICITUD_ORIGINAL|ACLARACIONES)>?\s*$/i.test(line)) return;
    const head = matchHeading(line);
    if (head) {
      if (!groups.has(head.key)) groups.set(head.key, []);
      current = groups.get(head.key);
      if (head.rest) current.push(head.rest);
      return;
    }
    if (current) current.push(line);
  });
  const blocks = [];
  const ORDER = ['rol', 'tarea', 'contexto', 'tono', 'formato', 'restricciones'];
  ORDER.forEach(key => {
    if (!groups.has(key)) return;
    const lines = groups.get(key).map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;
    blocks.push({ key, label: BLOCK_LABELS[key], lines });
  });
  return { blocks, raw: text.trim() };
}

async function applyRefineWithAi(note) {
  const prompt = `Eres especialista en ingeniería de prompts. Modifica el siguiente prompt estructurado según la indicación de refinamiento dada por el usuario.

PROMPT ACTUAL:
` + currentText() + `

INDICACIÓN DE REFINAMIENTO:
` + note + `

REGLAS OBLIGATORIAS:
- Conserva la estructura de seis bloques (Rol, Tarea, Contexto, Tono y estilo, Formato de salida, Restricciones y límites).
- Aplica el ajuste solicitado con precisión dentro del bloque correspondiente.
- Devuelve únicamente el prompt estructurado con los encabezados seguidos de dos puntos, sin comentarios ni explicaciones adicionales.`;

  const r = await runModel(prompt, 1600);
  const text = (r.text || '').trim();
  if (!text) throw new Error('No se recibió respuesta de la IA.');
  const norm = normalizePrompt(text);
  if (norm.blocks && norm.blocks.length >= 2) {
    state.blocks = norm.blocks;
    renderBlocks(norm.blocks);
    setStatus('#resultStatus', 'Ajuste aplicado con éxito por la IA.', 'ok');
  } else {
    state.blocks = [{ key: '', label: '', lines: text.split('\n') }];
    renderBlocks(state.blocks);
    setStatus('#resultStatus', 'Ajuste aplicado.', 'ok');
  }
}

/* ---------- Render y edición de bloques ---------- */
function currentText(){return composeBlocks(state.blocks)}
function validBlockCount(blocks){return (blocks||[]).filter(b=>b.key&&blockBody(b).trim()).length}
function fitBlock(el){el.style.height='auto';el.style.height=Math.max(48,Math.min(520,el.scrollHeight+2))+'px'}
function updateMeta(){
  const text=currentText();
  const wc = wordCount(text);
  const n = validBlockCount(state.blocks);
  const estSaved = Math.max(2, Math.min(5, Math.round(n * 0.6) + (wc > 80 ? 1 : 0)));
  const metaSizeEl = $('#metaSize');
  if (metaSizeEl) {
    metaSizeEl.innerHTML = wc + ' palabras · ' + text.length + ' caracteres <span class="savings-estimate" title="Al estructurar el prompt con rol, contexto y límites, la IA no necesita hacerte preguntas de ida y vuelta para entender qué buscas.">⚡ Ahorras ~' + estSaved + ' preguntas de aclaración con este prompt</span>';
  }
  const structComp = $('#compareStructuredText');
  if (structComp) structComp.textContent = text;
  $('#metaParts').textContent=state.category==='auto'?'Área: automática':'Área: '+categoryLabel();
  if(state.level==='basic'){
    $('#metaMode').textContent='Básico · '+n+' bloque'+(n===1?'':'s');
    $('#resultBadge').textContent='Básico · '+n+' bloque'+(n===1?'':'s');
  }
}
function renderBlocks(blocks){
  const host=$('#promptBlocks');
  host.innerHTML='';
  blocks.forEach(block=>{
    const wrap=document.createElement('div');
    wrap.className='pblock';
    const label=block.key?(BLOCK_LABELS[block.key]||block.label||''):'';
    if(label){const head=document.createElement('h3');head.className='pblockhead';head.textContent=label;wrap.appendChild(head)}
    const area=document.createElement('textarea');
    area.className='pblockbody';
    area.rows=2;
    area.spellcheck=true;
    area.value=blockBody(block);
    area.setAttribute('aria-label',label||'Contenido del bloque');
    area.addEventListener('input',()=>{block.lines=area.value.split('\n');fitBlock(area);updateMeta()});
    wrap.appendChild(area);
    host.appendChild(wrap);
  });
  $$('.pblockbody').forEach(fitBlock);
  requestAnimationFrame(()=>$$('.pblockbody').forEach(fitBlock));
  updateMeta();
}

/* ---------- Flujo ---------- */
function categoryLabel(){return ({images:'creación de imágenes',writing:'redacción',learning:'aprendizaje o investigación',work:'tarea de trabajo'})[state.category]||'determinada por el propio texto'}
function modeLabel(){return state.level==='guided'?'Guiado':'Avanzado'}
function show(which){
  state.phase=which;
  document.body.dataset.view=which;
  $('#start').classList.toggle('hidden',which!=='start');
  $('#chat').classList.toggle('hidden',which!=='chat');
  $('#result').classList.toggle('hidden',which!=='result');
  if(which==='start')window.scrollTo({top:0,behavior:'smooth'});else goPanel();
  if(which==='chat'&&!$('#chat').classList.contains('hidden')&&$('#answer').offsetParent)$('#answer').focus();
}
function selectedLevel(level){state.level=level;$$('.mode').forEach(b=>{const yes=b.dataset.level===level;b.classList.toggle('selected',yes);b.setAttribute('aria-pressed',String(yes))})}
function selectedCategory(v){state.category=v;$$('.chip').forEach(b=>{const yes=b.dataset.category===v;b.classList.toggle('selected',yes);b.setAttribute('aria-pressed',String(yes))})}
$$('.mode').forEach(b=>b.addEventListener('click',()=>selectedLevel(b.dataset.level)));
$$('.chip').forEach(b=>b.addEventListener('click',()=>selectedCategory(b.dataset.category)));
function setStatus(id,text,kind=''){const el=$(id);if(!el)return;el.textContent=text;el.className='status'+(kind?' '+kind:'')}
function panelOffset(){const el=$('#app');return Math.max(0,el.getBoundingClientRect().top+window.pageYOffset-76)}
function goPanel(){const root=document.documentElement;const prev=root.style.scrollBehavior;root.style.scrollBehavior='auto';window.scrollTo({top:panelOffset(),behavior:'auto'});root.style.scrollBehavior=prev}

function renderQuestion(){
  const count=state.questions.length;
  const q=state.questions[state.index];
  const qText = typeof q === 'string' ? q : (q && q.text ? q.text : String(q || ''));
  $('#progress').textContent='Pregunta '+(state.index+1)+' de '+count+' · '+modeLabel();
  $('#rawSummary').textContent=state.idea;
  $('#questionText').textContent=qText;
  $('#answer').value='';
  $('#chatError').classList.add('hidden');
  $('#questionWrap').classList.remove('hidden');
  setStatus('#chatStatus','');
  show('chat');
}
function renderResult(kind,blocks){
  if (state.activeTemplate) {
    applyTemplateToBlocks(blocks, state.activeTemplate);
  }
  state.blocks=blocks;
  const basic=kind==='basic';
  $('#backResult').textContent=basic?'← Volver a la solicitud':'← Volver a las preguntas';
  $('#originalBox').classList.toggle('hidden',!basic);
  $('#originalBox').open=false;
  $('#originalText').textContent=basic?state.idea:'';

  // Actualizar vista comparativa Antes vs Después
  const origComp = $('#compareOriginalText');
  if (origComp) origComp.textContent = state.idea || 'Sin texto inicial.';
  const structComp = $('#compareStructuredText');
  if (structComp) structComp.textContent = composeBlocks(blocks);

  $('#resultTitle').textContent=basic?'Tu prompt estructurado':'Tu prompt final';
  $('#resultDesc').textContent=basic?'Revisa y edita cada bloque antes de copiar el prompt.':'Tus respuestas están integradas en los bloques. Revísalo antes de copiarlo.';
  $('#refinePanel').classList.add('hidden');
  $('#refineInput').value='';
  if ($('#saveTemplatePanel')) $('#saveTemplatePanel').classList.add('hidden');
  if ($('#openInAiWrap')) $('#openInAiWrap').classList.add('hidden');
  $('#metaMode').classList.toggle('hidden',basic);
  if(!basic){
    $('#metaMode').textContent=modeLabel()+' · '+state.questions.length+' preguntas';
    $('#resultBadge').textContent='Prompt final · '+modeLabel();
  }
  show('result');
  renderBlocks(blocks);
  requestAnimationFrame(goPanel);
  setStatus('#resultStatus','Prompt listo para copiar.','ok');
}

async function begin(forceLocal = false){
  state.idea=$('#idea').value.trim();
  if(!state.idea){setStatus('#startStatus','Escribe tu solicitud para continuar.','error');$('#idea').focus();return}
  if(wordCount(state.idea)<3){setStatus('#startStatus','Añade un poco más de detalle: qué necesitas y para quién.','error');$('#idea').focus();return}
  setStatus('#startStatus','');
  $('#answerBtn').textContent='Continuar';

  const ready = !forceLocal && isModelReady();
  state.engineMode = ready ? 'ai' : 'local';

  if (!ready && !forceLocal) {
    const statusEl = $('#startStatus');
    statusEl.innerHTML = '⚠️ No se ha detectado una API Key activa en <code>config.js</code>. <a href="javascript:void(0)" id="openConfigFromStatus" style="color:var(--accent);font-weight:600;text-decoration:underline">Configura tu API Key aquí</a> o <a href="javascript:void(0)" id="useLocalFromStatus" style="color:var(--accent-deep);font-weight:600;text-decoration:underline">continúa con el motor local</a>.';
    statusEl.className = 'status error';
    const linkCfg = document.getElementById('openConfigFromStatus');
    if (linkCfg) linkCfg.onclick = openConfigModal;
    const linkLocal = document.getElementById('useLocalFromStatus');
    if (linkLocal) linkLocal.onclick = () => begin(true);
    return;
  }

  if (ready) {
    if (state.level === 'basic') {
      state.phase = 'working';
      setStatus('#startStatus', 'Generando prompt estructurado con IA…', 'working');
      $('#startBtn').disabled = true;
      try {
        const r = await runModel(structuredPrompt(), 1400);
        const text = (r.text || '').trim();
        if (!text) throw new Error('No se recibió respuesta de la IA. Vuelve a intentarlo.');
        const norm = normalizePrompt(text);
        if (norm.blocks.length < 2) {
          throw Object.assign(new Error('E_STRUCTURE'), { count: norm.blocks.length });
        }
        renderResult('basic', norm.blocks);
        if (r.stopReason === 'max_tokens') {
          setStatus('#resultStatus', 'El resultado puede estar incompleto (límite de tokens). Revísalo antes de copiarlo.', 'error');
        }
      } catch (e) {
        if (e && e.message === 'E_STRUCTURE') {
          setStatus('#startStatus', 'La IA devolvió una estructura incompleta. Vuelve a intentar generar el prompt.', 'error');
        } else {
          setStatus('#startStatus', e.message || 'Error al conectar con la IA.', 'error');
        }
      } finally {
        $('#startBtn').disabled = false;
        state.controller = null;
      }
      return;
    }

    state.questions = [];
    state.answers = [];
    state.index = 0;
    // Cantidad dinámica de preguntas según nivel y claridad del texto
    let count = state.level === 'guided' ? 3 : 5;
    if (wordCount(state.idea) > 28) {
      count = state.level === 'guided' ? 2 : 3;
    } else if (wordCount(state.idea) < 10) {
      count = state.level === 'guided' ? 4 : 6;
    }
    show('chat');
    $('#rawSummary').textContent = state.idea;
    $('#questionWrap').classList.add('hidden');
    setStatus('#chatStatus', 'Preparando preguntas de aclaración con IA…', 'working');
    $('#chatError').classList.add('hidden');
    try {
      const r = await runModel(contextualQuestionPrompt(count), 1200);
      state.questions = parseQuestions(r.text, count);
      renderQuestion();
    } catch (e) {
      $('#chatError').textContent = e.message || 'Error al preparar las preguntas con IA.';
      $('#chatError').classList.remove('hidden');
      setStatus('#chatStatus', 'Ocurrió un error con el servicio de IA.', 'error');
    }
    return;
  }

  // Fallback offline (motor determinista)
  const a = analyze(state.idea, state.category);
  state.analysis = a;
  state.current = a;
  if (state.level === 'basic') {
    state.questions = [];
    state.answers = [];
    renderResult('basic', buildPrompt(a));
    return;
  }
  const qPool = buildQuestions(a, state.level);
  let needed = state.level === 'guided' ? 3 : 6;
  if (wordCount(state.idea) > 28) {
    needed = state.level === 'guided' ? 2 : 4;
  }
  state.questions = qPool.slice(0, Math.min(qPool.length, needed));
  state.answers = [];
  state.index = 0;
  renderQuestion();
}

function submitAnswer(value){
  const answer=typeof value==='string'?value:$('#answer').value.trim();
  if(!answer&&typeof value!=='string'){
    setStatus('#chatStatus','Escribe una respuesta o usa «No tengo ese dato» u «Omitir».','error');
    $('#answer').focus();
    return;
  }
  state.answers[state.index]=answer;
  state.index++;
  if(state.index<state.questions.length){renderQuestion();return}
  finishPrompt();
}

async function finishPrompt(){
  show('chat');
  $('#questionWrap').classList.add('hidden');
  $('#chatError').classList.add('hidden');

  if (state.engineMode === 'ai' && isModelReady()) {
    setStatus('#chatStatus', 'Integrando tus respuestas y redactando el prompt final con IA…', 'working');
    try {
      const r = await runModel(finalPromptRequest(), 1600);
      const text = (r.text || '').trim();
      if (!text) throw new Error('No se recibió respuesta de la IA. Vuelve a intentarlo.');
      const norm = normalizePrompt(text);
      let blocks = norm.blocks;
      let warn = '';
      if (!blocks.length) {
        blocks = [{ key: '', label: '', lines: text.split('\n') }];
        warn = 'No se reconoció la estructura del prompt. Revisa el texto antes de copiarlo.';
      } else if (blocks.length < 3) {
        warn = 'El resultado contiene ' + blocks.length + ' de 6 bloques. Revísalo antes de copiarlo.';
      }
      renderResult('final', blocks);
      if (warn) setStatus('#resultStatus', warn, 'error');
      else if (r.stopReason === 'max_tokens') setStatus('#resultStatus', 'El resultado puede estar incompleto. Revísalo antes de copiarlo.', 'error');
    } catch (e) {
      $('#chatError').textContent = e.message || 'Error al generar el prompt final.';
      $('#chatError').classList.remove('hidden');
      setStatus('#chatStatus', 'No se pudo completar la generación. Inténtalo de nuevo.', 'error');
      $('#questionWrap').classList.remove('hidden');
      $('#progress').textContent = 'Aclaraciones completas';
      $('#answerBtn').textContent = 'Reintentar';
      $('#answerBtn').onclick = finishPrompt;
    }
    return;
  }

  // Motor Local
  setStatus('#chatStatus', '');
  const merged = mergeAnswers(state.analysis, state.questions, state.answers);
  state.current = merged;
  renderResult('final', buildPrompt(merged));
}

$('#startBtn').addEventListener('click', () => begin(false));
$('#answerBtn').addEventListener('click', () => submitAnswer());
$('#answer').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitAnswer(); } });
$('#dontKnowBtn').addEventListener('click', () => submitAnswer('__DONTKNOW__'));
$('#skipBtn').addEventListener('click', () => submitAnswer(''));
function finishWithWhatWeHave() {
  const curVal = $('#answer') ? $('#answer').value.trim() : '';
  if (curVal) {
    state.answers[state.index] = curVal;
  }
  finishPrompt();
}
const finishWithCurrentBtn = $('#finishWithCurrentBtn');
if (finishWithCurrentBtn) finishWithCurrentBtn.addEventListener('click', finishWithWhatWeHave);
const finishNowBtn = $('#finishNowBtn');
if (finishNowBtn) finishNowBtn.addEventListener('click', finishWithWhatWeHave);
const jumpToResultBtn = $('#jumpToResultBtn');
if (jumpToResultBtn) jumpToResultBtn.addEventListener('click', finishWithWhatWeHave);
$('#backStart').addEventListener('click', () => { state.controller?.abort(); show('start'); });
$('#backResult').addEventListener('click', () => {
  if (state.level === 'basic') show('start');
  else { state.index = Math.max(0, state.questions.length - 1); renderQuestion(); }
});
window.addEventListener('resize', () => { if (!$('#result').classList.contains('hidden')) $$('.pblockbody').forEach(fitBlock); });

/* ---------- Copiar ---------- */
let copyFallback=null;
const copyLabelOrig=$('#copyBtn').textContent;
function clearCopyFallback(){if(copyFallback){copyFallback.remove();copyFallback=null}}
function selectPrompt(){
  clearCopyFallback();
  const area=document.createElement('textarea');
  area.value=currentText();
  area.setAttribute('readonly','');
  area.style.position='fixed';
  area.style.top='-2000px';
  area.style.left='0';
  area.style.width='20px';
  area.style.height='20px';
  document.body.appendChild(area);
  area.focus({preventScroll:true});
  area.select();
  area.setSelectionRange(0,area.value.length);
  copyFallback=area;
  return area;
}
function copyLegacy(text){
  const active=document.activeElement;
  const sel=window.getSelection?window.getSelection():null;
  const ranges=[];
  if(sel){for(let i=0;i<sel.rangeCount;i++)ranges.push(sel.getRangeAt(i))}
  const area=document.createElement('textarea');
  area.value=text;
  area.setAttribute('readonly','');
  area.setAttribute('aria-hidden','true');
  area.tabIndex=-1;
  area.style.cssText='position:fixed;top:0;left:-9999px;opacity:0;pointer-events:none';
  document.body.appendChild(area);
  area.focus({preventScroll:true});
  area.select();
  area.setSelectionRange(0,text.length);
  let ok=false;
  try{ok=document.execCommand('copy')===true}catch(_){ok=false}
  area.remove();
  if(sel){sel.removeAllRanges();ranges.forEach(function(r){try{sel.addRange(r)}catch(_){}}) }
  if(active&&typeof active.focus==='function'){try{active.focus({preventScroll:true})}catch(_){}}
  return ok;
}
function copyFlash(ok){
  const btn=$('#copyBtn');
  if(!btn)return;
  btn.textContent=ok?'Copiado':'No se pudo copiar';
  clearTimeout(copyFlash.t);
  copyFlash.t=setTimeout(function(){btn.textContent=copyLabelOrig},1800);
}
async function copyPrompt(){
  const text=currentText();
  if(!String(text||'').trim()){setStatus('#resultStatus','Aún no hay un prompt para copiar.','error');return}
  clearCopyFallback();
  let ok=false;
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
    try{await navigator.clipboard.writeText(text);ok=true}catch(_){ok=false}
  }
  if(!ok)ok=copyLegacy(text);
  if(ok){
    copyFlash(true);
    setStatus('#resultStatus','Prompt copiado al portapapeles.','ok');
    const openAiWrap = $('#openInAiWrap');
    if (openAiWrap) {
      openAiWrap.classList.remove('hidden');
    }
  }else{
    selectPrompt();
    copyFlash(false);
    setStatus('#resultStatus','No se pudo copiar automáticamente. El texto quedó seleccionado: cópialo manualmente.','error');
  }
}
$('#copyBtn').addEventListener('click',copyPrompt);
['#openChatGptBtn', '#openClaudeBtn', '#openDeepSeekBtn', '#openGeminiBtn'].forEach(id => {
  const el = $(id);
  if (el) {
    el.addEventListener('click', () => {
      const text = currentText();
      if (String(text || '').trim()) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(text).catch(() => {});
        } else {
          copyLegacy(text);
        }
      }
    });
  }
});
$('#refineToggle').addEventListener('click',()=>$('#refinePanel').classList.toggle('hidden'));
$('#cancelRefine').addEventListener('click',()=>$('#refinePanel').classList.add('hidden'));
$('#applyRefine').addEventListener('click', async () => {
  const note = $('#refineInput').value.trim();
  if (!note) { setStatus('#resultStatus', 'Indica el ajuste que quieres aplicar.', 'error'); return; }

  if (state.engineMode === 'ai' && isModelReady()) {
    try {
      setStatus('#resultStatus', 'Aplicando ajuste con IA…', 'working');
      $('#applyRefine').disabled = true;
      await applyRefineWithAi(note);
      $('#refineInput').value = '';
      $('#refinePanel').classList.add('hidden');
    } catch (e) {
      setStatus('#resultStatus', e.message || 'Error al aplicar el ajuste con IA.', 'error');
    } finally {
      $('#applyRefine').disabled = false;
    }
    return;
  }

  const base = state.current || state.analysis;
  if (!base) { setStatus('#resultStatus', 'Primero genera un prompt para poder ajustarlo.', 'error'); return; }
  const res = applyRefine(base, note);
  state.current = res.analysis;
  renderBlocks(buildPrompt(res.analysis));
  $('#refineInput').value = '';
  $('#refinePanel').classList.add('hidden');
  setStatus('#resultStatus', 'Ajuste aplicado. Revisa el resultado antes de copiarlo.', 'ok');
});
$('#newBtn').addEventListener('click',()=>{
  state.idea='';state.questions=[];state.answers=[];state.index=0;state.blocks=[];state.analysis=null;state.current=null;
  $('#idea').value='';$('#answer').value='';$('#refineInput').value='';$('#promptBlocks').innerHTML='';
  $('#answerBtn').textContent='Continuar';
  selectedCategory('auto');selectedLevel('basic');
  setStatus('#startStatus','');setStatus('#chatStatus','');setStatus('#resultStatus','');
  if ($('#openInAiWrap')) $('#openInAiWrap').classList.add('hidden');
  updateTemplateUI();
  show('start');
});

/* ==========================================================================
   MODAL Y GESTIÓN DE CONFIGURACIÓN DE API
   ========================================================================== */
function openConfigModal() {
  const cfg = getConfig();
  const selProv = $('#cfgProvider');
  const inpKey = $('#cfgApiKey');
  const inpMod = $('#cfgModel');
  if (selProv) selProv.value = cfg.provider;
  if (inpKey) inpKey.value = cfg.apiKey;
  if (inpMod) inpMod.value = cfg.model;
  updateModalHelper(cfg.provider);
  setStatus('#apiTestStatus', '');
  const m = $('#apiModal');
  if (m) {
    m.classList.remove('hidden');
    if (inpKey) inpKey.focus();
  }
}

function closeConfigModal() {
  const m = $('#apiModal');
  if (m) m.classList.add('hidden');
}

function updateModalHelper(provider) {
  const meta = PROVIDERS[provider] || PROVIDERS.groq;
  const helperEl = $('#apiKeyHelper');
  if (helperEl) {
    helperEl.innerHTML = meta.helpText + ': <a href="' + meta.helpUrl + '" target="_blank" rel="noopener">' + meta.helpUrl + '</a>';
  }
  const modelHelperEl = $('#modelHelper');
  if (modelHelperEl) {
    modelHelperEl.textContent = 'Sugeridos para ' + meta.name + ': ' + meta.models.join(', ');
  }
  const modInput = $('#cfgModel');
  if (modInput && (!modInput.value || !meta.models.includes(modInput.value))) {
    modInput.value = meta.defaultModel;
  }
}

function updateApiBadge() {
  const cfg = getConfig();
  const btn = $('#apiConfigBtn');
  const txt = $('#apiStatusText');
  if (!btn || !txt) return;

  if (isModelReady()) {
    btn.className = 'navlink config-pill active';
    const shortModel = cfg.model.split('/').pop().slice(0, 16);
    txt.textContent = '🟢 ' + cfg.meta.name + ' (' + shortModel + ')';
    btn.setAttribute('title', 'Conectado a ' + cfg.meta.name + ' con modelo ' + cfg.model + '. Haz clic para cambiar.');
  } else {
    btn.className = 'navlink config-pill missing';
    txt.textContent = '⚙️ Configurar API';
    btn.setAttribute('title', 'No hay clave configurada. Haz clic para configurar tu API Key de Groq, OpenRouter o DeepSeek.');
  }
}

async function testApiConnection() {
  setStatus('#apiTestStatus', 'Probando conexión…', 'working');
  const provider = ($('#cfgProvider') && $('#cfgProvider').value) || 'groq';
  const apiKey = ($('#cfgApiKey') && $('#cfgApiKey').value.trim()) || '';
  const model = ($('#cfgModel') && $('#cfgModel').value.trim()) || '';
  const meta = PROVIDERS[provider] || PROVIDERS.groq;

  if (!apiKey) {
    setStatus('#apiTestStatus', 'Ingresa una clave de API antes de probar.', 'error');
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + apiKey
  };
  if (meta.headers) Object.assign(headers, meta.headers);

  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  try {
    const res = await fetch(meta.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: model || meta.defaultModel,
        messages: [{ role: 'user', content: 'Di OK' }],
        max_tokens: 5,
        temperature: 0.1
      })
    });
    const dt = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    if (!res.ok) {
      let errTxt = '';
      try {
        const j = await res.json();
        errTxt = (j && j.error && j.error.message) || j.message || '';
      } catch (_) {
        errTxt = 'HTTP ' + res.status;
      }
      setStatus('#apiTestStatus', 'Error de conexión (' + res.status + '): ' + errTxt, 'error');
      return;
    }
    const data = await res.json();
    const reply = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    setStatus('#apiTestStatus', '✓ Conexión exitosa con ' + meta.name + ' (' + dt + 'ms). Respuesta: "' + reply.trim() + '"', 'ok');
  } catch (err) {
    setStatus('#apiTestStatus', 'No se pudo conectar: ' + err.message, 'error');
  }
}

const apiBtn = $('#apiConfigBtn');
if (apiBtn) apiBtn.addEventListener('click', openConfigModal);
const closeBtn = $('#closeApiModal');
if (closeBtn) closeBtn.addEventListener('click', closeConfigModal);
const modalEl = $('#apiModal');
if (modalEl) {
  modalEl.addEventListener('click', e => {
    if (e.target === modalEl) closeConfigModal();
  });
}
const provSel = $('#cfgProvider');
if (provSel) {
  provSel.addEventListener('change', e => {
    updateModalHelper(e.target.value);
  });
}
const toggleVis = $('#toggleApiKeyVis');
if (toggleVis) {
  toggleVis.addEventListener('click', () => {
    const inp = $('#cfgApiKey');
    if (!inp) return;
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
    toggleVis.textContent = isPass ? 'Ocultar' : 'Mostrar';
  });
}
const testBtn = $('#testApiBtn');
if (testBtn) testBtn.addEventListener('click', testApiConnection);
const saveBtn = $('#saveApiBtn');
if (saveBtn) {
  saveBtn.addEventListener('click', () => {
    const provider = ($('#cfgProvider') && $('#cfgProvider').value) || 'groq';
    const apiKey = ($('#cfgApiKey') && $('#cfgApiKey').value.trim()) || '';
    const model = ($('#cfgModel') && $('#cfgModel').value.trim()) || '';
    saveConfig({ provider, apiKey, model });
    setStatus('#apiTestStatus', '✓ Configuración guardada en tu navegador.', 'ok');
    setTimeout(() => {
      closeConfigModal();
      setStatus('#startStatus', '');
    }, 600);
  });
}

/* ==========================================================================
   SISTEMA DE «MIS PLANTILLAS» CON LOCALSTORAGE
   ========================================================================== */
const STORAGE_KEY_TEMPLATES = 'prompta_templates_v1';

const DEFAULT_TEMPLATES = [
  {
    id: 'tpl_tienda_ropa',
    name: 'Tienda de Ropa',
    context: '• Negocio: Tienda de moda urbana y ropa casual juvenil.\n• Público: Jóvenes de 18 a 30 años que buscan vestir con estilo.\n• Canales de venta: Instagram y WhatsApp, envíos a todo el país.',
    tone: 'Tono juvenil, cercano y persuasivo. Escribe para jóvenes interesados en moda urbana. Mantén el mismo registro de principio a fin.',
    role: 'Actúa como copywriter especializado en moda urbana.'
  },
  {
    id: 'tpl_tesis',
    name: 'Tesis',
    context: '• Proyecto: Investigación académica universitaria.\n• Metodología: Análisis cualitativo y cuantitativo con fuentes académicas arbitradas.\n• Ámbito: Educación superior y rigurosidad científica.',
    tone: 'Tono formal, analítico y académico. Redacción objetiva en tercera persona. Mantén el mismo registro de principio a fin.',
    role: 'Actúa como docente e investigador académico.'
  },
  {
    id: 'tpl_youtube',
    name: 'YouTube',
    context: '• Canal: Canal de YouTube sobre tecnología, herramientas digitales y productividad.\n• Audiencia: Creadores de contenido y entusiastas tecnológicos.\n• Formato: Guiones dinámicos con gancho inicial, desarrollo y llamada a la acción.',
    tone: 'Tono dinámico, entusiasta y claro. Explicaciones directas y fáciles de seguir. Mantén el mismo registro de principio a fin.',
    role: 'Actúa como guionista y creador de contenido para YouTube.'
  }
];

function getTemplates() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(DEFAULT_TEMPLATES));
      return DEFAULT_TEMPLATES.slice();
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_TEMPLATES.slice();
  } catch (e) {
    console.warn('LocalStorage no disponible:', e);
    return DEFAULT_TEMPLATES.slice();
  }
}

function saveTemplate(tpl) {
  try {
    const list = getTemplates();
    const idx = list.findIndex(x => x.id === tpl.id || x.name.toLowerCase() === tpl.name.toLowerCase());
    if (idx >= 0) {
      list[idx] = Object.assign({}, list[idx], tpl);
    } else {
      list.push(tpl);
    }
    localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(list));
    state.activeTemplate = tpl;
    renderTemplateSelect(tpl.id);
    return true;
  } catch (e) {
    console.warn('Error al guardar plantilla:', e);
    return false;
  }
}

function deleteTemplate(id) {
  try {
    let list = getTemplates();
    list = list.filter(x => x.id !== id);
    localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(list));
    renderTemplateSelect();
    return true;
  } catch (e) {
    console.warn('Error al eliminar plantilla:', e);
    return false;
  }
}

function renderTemplateSelect(selectedId = '') {
  const sel = $('#templateSelect');
  if (!sel) return;
  const list = getTemplates();
  sel.innerHTML = '<option value="">-- Cargar mi plantilla: [Tienda de Ropa / Tesis / YouTube] --</option>';
  list.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    const isDef = DEFAULT_TEMPLATES.some(d => d.id === t.id);
    opt.textContent = t.name + (isDef ? ' (Sugerida)' : ' (Guardada)');
    if (selectedId && t.id === selectedId) opt.selected = true;
    else if (state.activeTemplate && state.activeTemplate.id === t.id) opt.selected = true;
    sel.appendChild(opt);
  });
  updateTemplateUI();
}

function updateTemplateUI() {
  const banner = $('#templateBanner');
  const bannerText = $('#templateBannerText');
  const delBtn = $('#deleteTemplateBtn');
  if (state.activeTemplate) {
    if (banner) {
      banner.classList.remove('hidden');
      if (bannerText) bannerText.textContent = 'Plantilla activa: «' + state.activeTemplate.name + '». Pre-llenará los bloques de Contexto y Tono.';
    }
    if (delBtn) delBtn.classList.remove('hidden');
  } else {
    if (banner) banner.classList.add('hidden');
    if (delBtn) delBtn.classList.add('hidden');
  }
}

function applyTemplateToBlocks(blocks, tpl) {
  if (!tpl || !Array.isArray(blocks)) return blocks;

  // 1. Contexto
  if (tpl.context) {
    const tplLines = tpl.context.split('\n').map(l => l.trim()).filter(Boolean);
    const ctxBlock = blocks.find(b => b.key === 'contexto');
    if (ctxBlock) {
      const combined = (ctxBlock.lines || []).slice();
      tplLines.forEach(tl => {
        const p = plain(tl);
        if (!combined.some(el => plain(el).includes(p) || p.includes(plain(el)))) {
          combined.push(tl);
        }
      });
      ctxBlock.lines = combined;
    } else {
      blocks.push({
        key: 'contexto',
        label: BLOCK_LABELS.contexto,
        lines: tplLines
      });
    }
  }

  // 2. Tono y estilo
  if (tpl.tone) {
    const toneBlock = blocks.find(b => b.key === 'tono');
    if (toneBlock) {
      toneBlock.lines = [tpl.tone.trim()];
    } else {
      blocks.push({
        key: 'tono',
        label: BLOCK_LABELS.tono,
        lines: [tpl.tone.trim()]
      });
    }
  }

  // 3. Rol (opcional de plantilla)
  if (tpl.role) {
    const roleBlock = blocks.find(b => b.key === 'rol');
    if (roleBlock) {
      const curRole = (roleBlock.lines && roleBlock.lines[0]) || '';
      if (!curRole || /especialista|consultor de gestión y oficina|consultor de gestión empresarial/i.test(curRole)) {
        roleBlock.lines = [tpl.role.trim()];
      }
    } else {
      blocks.unshift({
        key: 'rol',
        label: BLOCK_LABELS.rol,
        lines: [tpl.role.trim()]
      });
    }
  }

  // Mantener orden canónico de 6 bloques
  const ORDER = ['rol', 'tarea', 'contexto', 'tono', 'formato', 'restricciones'];
  blocks.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
  return blocks;
}

function getVisibleBlockText(key) {
  const blockWrap = document.querySelector('[data-key="' + key + '"]');
  if (blockWrap) {
    const ta = blockWrap.querySelector('.pblockbody');
    if (ta && ta.value) return ta.value.trim();
  }
  const b = state.blocks.find(x => x.key === key);
  return b ? blockBody(b) : '';
}

function onConfirmSaveTemplate() {
  const nameInput = $('#templateNameInput');
  const name = nameInput ? nameInput.value.trim() : '';
  if (!name) {
    setStatus('#resultStatus', 'Escribe un nombre para identificar tu plantilla.', 'error');
    if (nameInput) nameInput.focus();
    return;
  }
  const ctx = getVisibleBlockText('contexto');
  const tone = getVisibleBlockText('tono');
  const role = getVisibleBlockText('rol');

  if (!ctx && !tone) {
    setStatus('#resultStatus', 'El prompt actual no tiene Contexto ni Tono para guardar.', 'error');
    return;
  }

  const newTpl = {
    id: 'tpl_' + Date.now(),
    name: name,
    context: ctx,
    tone: tone,
    role: role,
    updatedAt: Date.now()
  };

  saveTemplate(newTpl);
  state.activeTemplate = newTpl;
  if ($('#saveTemplatePanel')) $('#saveTemplatePanel').classList.add('hidden');
  if (nameInput) nameInput.value = '';
  setStatus('#resultStatus', 'Plantilla «' + name + '» guardada en LocalStorage. Lista para reusar en cualquier momento.', 'ok');
}

// Inicializar eventos de plantillas
const selTpl = $('#templateSelect');
if (selTpl) {
  selTpl.addEventListener('change', e => {
    const id = e.target.value;
    if (!id) {
      state.activeTemplate = null;
      updateTemplateUI();
      return;
    }
    const list = getTemplates();
    const tpl = list.find(x => x.id === id);
    if (tpl) {
      state.activeTemplate = tpl;
      updateTemplateUI();
      setStatus('#startStatus', 'Plantilla «' + tpl.name + '» cargada. Se pre-llenarán Contexto y Tono automáticamente.', 'ok');
    }
  });
}

const clearTplBtn = $('#clearTemplateBtn');
if (clearTplBtn) {
  clearTplBtn.addEventListener('click', () => {
    state.activeTemplate = null;
    const sel = $('#templateSelect');
    if (sel) sel.value = '';
    updateTemplateUI();
    setStatus('#startStatus', 'Plantilla desactivada.', '');
  });
}

const delTplBtn = $('#deleteTemplateBtn');
if (delTplBtn) {
  delTplBtn.addEventListener('click', () => {
    if (!state.activeTemplate) return;
    const name = state.activeTemplate.name;
    if (confirm('¿Eliminar la plantilla «' + name + '» de tu navegador?')) {
      deleteTemplate(state.activeTemplate.id);
      state.activeTemplate = null;
      const sel = $('#templateSelect');
      if (sel) sel.value = '';
      updateTemplateUI();
      setStatus('#startStatus', 'Plantilla «' + name + '» eliminada de LocalStorage.', 'ok');
    }
  });
}

const saveTplBtn = $('#saveTemplateBtn');
if (saveTplBtn) {
  saveTplBtn.addEventListener('click', () => {
    const panel = $('#saveTemplatePanel');
    if (!panel) return;
    panel.classList.toggle('hidden');
    if (!panel.classList.contains('hidden')) {
      const inp = $('#templateNameInput');
      if (inp) {
        if (!inp.value.trim()) {
          const dom = (state.analysis && state.analysis.domain) || '';
          inp.placeholder = dom ? 'Ej: ' + capFirst(dom) : 'Ej: Tienda de Ropa, Tesis, YouTube...';
        }
        inp.focus();
      }
    }
  });
}

const cancelSaveTplBtn = $('#cancelSaveTemplateBtn');
if (cancelSaveTplBtn) {
  cancelSaveTplBtn.addEventListener('click', () => {
    const panel = $('#saveTemplatePanel');
    if (panel) panel.classList.add('hidden');
  });
}

const confirmSaveTplBtn = $('#confirmSaveTemplateBtn');
if (confirmSaveTplBtn) {
  confirmSaveTplBtn.addEventListener('click', onConfirmSaveTemplate);
}

// Cargar plantillas al iniciar
renderTemplateSelect();

// Modal de Extensión
const openExtBtn = $('#openExtModalBtn');
const closeExtBtn = $('#closeExtModalBtn');
const extModal = $('#extensionModal');
if (openExtBtn && extModal) {
  openExtBtn.addEventListener('click', () => extModal.classList.remove('hidden'));
}
if (closeExtBtn && extModal) {
  closeExtBtn.addEventListener('click', () => extModal.classList.add('hidden'));
}
if (extModal) {
  extModal.addEventListener('click', (e) => {
    if (e.target === extModal) extModal.classList.add('hidden');
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !extModal.classList.contains('hidden')) {
      extModal.classList.add('hidden');
    }
  });
}

// Inicializar el badge del estado de la API
updateApiBadge();

/* ---------- Navegación del sitio y páginas legales ---------- */
const DOC_TITLES={privacidad:'Política de privacidad — Prompta',terminos:'Términos de uso — Prompta',contacto:'Contacto — Prompta'};
const DOC_IDS=Object.keys(DOC_TITLES);
const BASE_TITLE=document.title;
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent=String(new Date().getFullYear());
function route(){
  const raw=decodeURIComponent(location.hash.replace(/^#\/?/,''));
  const isDoc=DOC_IDS.includes(raw);
  $('#site').classList.toggle('hidden',isDoc);
  $('#docview').classList.toggle('hidden',!isDoc);
  DOC_IDS.forEach(id=>$('#doc-'+id).classList.toggle('hidden',raw!==id));
  document.body.dataset.doc=isDoc?'on':'off';
  if(isDoc){
    document.title=DOC_TITLES[raw];
    const h=$('#doc-'+raw+' .doctitle');
    window.scrollTo({top:0,behavior:'auto'});
    if(h){h.setAttribute('tabindex','-1');h.focus({preventScroll:true})}
  }else{
    document.title=BASE_TITLE;
    if(raw){
      const el=document.getElementById(raw);
      if(el&&!el.classList.contains('hidden')&&!el.closest('.hidden'))el.scrollIntoView({behavior:'auto',block:'start'});
    }
  }
}
window.addEventListener('hashchange',route);
route();
})();

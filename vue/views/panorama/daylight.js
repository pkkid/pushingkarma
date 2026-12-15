import {Vector4} from 'three'

// One continuous set of weights drives the sky, shore, water, fabric and fauna.
export const light = {value: new Vector4(0, 1, 0, 0)}
const stops = ['sunrise', 'day', 'sunset', 'night']
const stageSeconds = 144 // Hold for 72 seconds, then blend for 72.
const basis = stops.map((_, i) => new Vector4(0, 0, 0, 0).setComponent(i, 1))
const target = new Vector4(),
  previous = new Vector4()
let mode = 1,
  cycleStart = 0
export function setLight(choice, t, immediate = false, cycleFraction = 0) {
  mode = stops.indexOf(choice)
  previous.copy(light.value)
  cycleStart = t - cycleFraction * stageSeconds * stops.length
  if (immediate) {
    illuminate(t, true)
    previous.copy(light.value)
  }
}
export function illuminate(t, immediate = false) {
  if (mode < 0) {
    const position = ((t - cycleStart) / stageSeconds + 1) % stops.length
    const i = Math.floor(position)
    const f = Math.max(0, 2 * (position - i) - 1)
    target.lerpVectors(basis[i], basis[(i + 1) % stops.length], f * f * (3 - 2 * f))
  } else {
    target.copy(basis[mode])
  }
  const fade = immediate ? 1 : Math.min(1, (t - cycleStart) / 2.8)
  light.value.lerpVectors(previous, target, fade * fade * (3 - 2 * fade))
}

export const daylightGLSL = `
  uniform vec4 light;
  float riverLuma(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }
  float lamplight() { return dot(light,vec4(.54,.085,.79,1.)); }
  vec3 tint(vec3 c,float fog,float lit) {
    float v=riverLuma(c);
    // Cool skylight in the shadows. Let wood, canvas and produce keep
    // their local colour as they move into the light.
    vec3 desat=mix(vec3(v),c,.94);
    desat=max(vec3(.006),desat+(v-.45)*.19*(1.-fog));
    vec3 cool=desat*vec3(.84,.924,.97)+vec3(.0,.032,.052)*(1.-v);
    vec3 day=cool*vec3(.986,.987,.986);
    vec3 sunrise=cool*vec3(.64,.73,.84)+v*v*vec3(.27,.125,.053);
    vec3 sunset=cool*vec3(.74,.58,.6)+v*v*vec3(.44,.15,.022);
    vec3 night=cool*vec3(.235,.34,.485)+vec3(.002,.012,.04)*v;
    vec3 paint=day*light.y+sunrise*light.x+sunset*light.z+night*light.w;
    vec3 air=vec3(.45,.615,.7)*light.y+vec3(.49,.58,.69)*light.x+
             vec3(.55,.48,.49)*light.z+vec3(.067,.143,.227)*light.w;
    paint+=lit*lamplight()*(.076+v)*vec3(1.,.56,.21);
    return mix(paint,air,fog);
  }
`

// One signed exposure gives twilight a short interval of empty sky.
// It also keeps interrupted clock changes from lighting both bodies.
export const skyGLSL = `
  vec2 exposure() {
    float phase=light.x+light.z-light.w;
    return smoothstep(vec2(.08),vec2(.99),vec2(phase,-phase));
  }
  vec3 backdrop(vec2 p,bool reflected) {
    float altitude=smoothstep(.62,1.,(p.y-viewOrigin.y)/dimensions.y);
    float veil=fbm(p*vec2(.003,.009)+vec2(.008*time,0.))-.5;
    vec3 day=mix(vec3(.91,.938,.972),vec3(.846,.9,.951),altitude);
    vec3 sunrise=mix(vec3(.89,.855,.84),vec3(.744,.781,.851),altitude);
    vec3 dusk=mix(vec3(.91,.737,.644),vec3(.746,.657,.704),altitude);
    vec3 night=mix(vec3(.125,.212,.326),vec3(.029,.068,.153),altitude);
    vec3 sky=light.x*sunrise+light.y*day+light.z*dusk+light.w*night;
    sky+=veil*vec3(.046,.039,.032);

    vec2 star=p/23.;
    vec2 cell=floor(star);
    float seed=hash(cell);
    float dist=length(fract(star)-.16-.68*vec2(hash(cell+1.),hash(cell+2.)));
    sky+=smoothstep(.35,.98,light.w)*step(.85,seed)*(.16+.22*seed)*(1.-smoothstep(.002,.064,dist));

    vec2 visible=exposure();
    float radius=min(dimensions.y*.021,dimensions.x*.039);
    float d=length(p-vec2(shine,viewOrigin.y+dimensions.y*.862))/radius;
    float edge=max(fwidth(d)*.65,.04);
    float disc=1.-smoothstep(1.-edge,1.+edge,d);
    float evening=light.z/max(.001,light.x+light.z);
    vec3 sun=mix(vec3(1.,.96,.821),vec3(1.,.895,.683),evening);
    vec3 moon=vec3(.91,.936,.967);
    vec3 halo=vec3(.203,.108,.047)*visible.x*exp(-d*.175)
             +vec3(.132,.173,.224)*visible.y*exp(-d*.32);
    if(reflected) { return sky+halo; }
    return (sky+halo)*(1.-disc*(visible.x+visible.y))+disc*(sun*visible.x+moon*visible.y);
  }
`

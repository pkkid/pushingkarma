import {BufferGeometry, Float32BufferAttribute} from 'three'

// Upper silhouette of tak/ridges.webp, traced in half-resolution image
// coordinates. Even the very pale peaks on the right are solid terrain.
const crest = [
  [0, 78],
  [5, 79],
  [9, 79],
  [13, 81],
  [19, 82],
  [26, 81],
  [31, 82],
  [37, 86],
  [46, 87],
  [54, 90],
  [59, 92],
  [64, 95],
  [70, 97],
  [74, 101],
  [80, 103],
  [84, 105],
  [89, 110],
  [96, 112],
  [99, 114],
  [104, 114],
  [109, 116],
  [115, 122],
  [123, 126],
  [128, 125],
  [133, 128],
  [143, 126],
  [151, 126],
  [164, 123],
  [175, 122],
  [181, 120],
  [191, 120],
  [197, 117],
  [200, 118],
  [209, 114],
  [224, 113],
  [235, 111.5],
  [247, 112],
  [259, 115],
  [264, 115],
  [272, 118],
  [284, 123],
  [292, 124],
  [304, 125],
  [319, 128],
  [329, 129],
  [340, 127],
  [357, 123],
  [365, 122],
  [381, 124],
  [393, 126],
  [410, 131],
  [423, 134],
  [437, 137],
  [445, 140],
  [461, 138],
  [480, 136],
  [499, 139],
  [512, 135],
  [531, 133],
  [550, 132],
  [561, 130],
  [582, 121],
  [602, 119],
  [620, 117],
  [627, 115],
  [642, 108],
  [658, 104],
  [669, 104],
  [686, 99],
  [695, 98.5],
  [709, 101],
  [726, 106],
  [739, 104],
  [758, 98],
  [770, 96],
  [775, 93],
  [786, 91],
  [799, 86],
  [815, 78],
  [830, 73],
  [844, 71],
  [859, 73],
  [875, 75],
  [901, 68],
  [914, 67],
  [932, 70],
  [958, 71],
  [972, 73],
  [994, 71],
  [1010, 67],
  [1026, 69],
  [1043, 75],
  [1055, 78],
  [1066, 81],
  [1086, 82],
]

export function ridgeGeometry() {
  const positions = [],
    uv = [],
    indices = [],
    inset = []
  const shore = 0.225
  // A strip between the skyline and waterline. The UVs stop just
  // inside the outline to keep the pale paper out of the mip levels.
  for (const [x, y] of crest) {
    const u = x / 1086 - 0.5
    const top = 1 - y / 362
    const i = positions.length / 3
    positions.push(u, 0, 0, u, top - shore + 0.003, 0)
    inset.push(top - shore, 0)
    uv.push(u + 0.5, shore, u + 0.5, top - 0.004)
    if (i > 0) {
      indices.push(i - 2, i, i - 1, i - 1, i, i + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute('inset', new Float32BufferAttribute(inset, 1))
  geometry.setIndex(indices)
  return geometry
}

// The sky and its occluders must be reflected about the same waterline.
export const reflectionScale = 1.08
export const ridgeVertex = `
  uniform float reflectedPass;
  attribute float inset;
  varying vec2 st,p;
  varying float margin;
  void main() {
    st=uv;
    margin=inset;
    p=(modelMatrix*vec4(position,1.)).xy;
    float y=reflectedPass>.5 ? -p.y/${reflectionScale} : p.y;
    gl_Position=projectionMatrix*viewMatrix*vec4(p.x,y,0.,1.);
  }
`

export const ridgeFragment = `
  varying vec2 st,p;
  varying float margin;
  uniform sampler2D ridges;
  void main() {
    vec3 c=texture2D(ridges,st,1.08).rgb;
    float mist=fbm(p*vec2(.0032,.019)+vec2(-.029*time,.002*time));
    float mistBand=exp(-abs(p.y-58.-mist*31.)*.012);
    c=mix(c,vec3(.706,.811,.89),mistBand*(.12+.32*mist));
    float haze=smoothstep(.804,.92,riverLuma(c));
    vec3 day=c*vec3(.93,.959,.986);
    vec3 sunrise=c*vec3(.744,.815,.892)+haze*vec3(.117,.056,.016);
    vec3 dusk=c*vec3(.745,.669,.705)+haze*vec3(.117,.093,.054);
    vec3 night=c*vec3(.162,.253,.369)+vec3(.002,.01,.035);
    night=mix(night,vec3(.034,.086,.18),haze*smoothstep(.45,1.,p.y/550.));
    float grain=(hash(gl_FragCoord.xy)-.5)*.009;
    float edge=margin+.0022*(noise(st*vec2(430.,56.))-.5);
    float coverage=smoothstep(0.,.006,edge);
    gl_FragColor=vec4(light.x*sunrise+light.y*day+light.z*dusk+light.w*night+grain,coverage);
  }
`

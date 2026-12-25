import * as T from 'three'

type Scalar = { value: number }
type Palette = { zenith: T.Color; haze: T.Color; floorTint: T.Color; sun: T.Color; sky: T.Color }

// One clip-space triangle. Only the ground ray uses the off-axis car projection.
// The sky shares its horizon but keeps a constant apparent scale during auto-fit.
export function landscape(scene: T.Scene, palette: Palette, upper: T.Color, lower: T.Color,
  night: Scalar, shade: Scalar, bufferHeight: Scalar) {
  const body = { value: new T.Vector3() }
  const lens = { value: new T.Vector4() }
  const view = { value: new T.Vector4() }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3))
  const material = new T.ShaderMaterial({
    uniforms: {
      body, lens, view, night, shade, bufferHeight, upper: { value: upper }, lower: { value: lower },
      zenith: { value: palette.zenith }, haze: { value: palette.haze }, ground: { value: palette.floorTint },
      sun: { value: palette.sun }, sky: { value: palette.sky },
    },
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 ndc;
      void main(){
        ndc = position.xy;
        gl_Position = vec4(ndc,0.0,1.0);
      }`,
    fragmentShader: `
      varying vec2 ndc;
      uniform vec4 lens, view;
      uniform vec3 zenith, haze, ground, sun, sky, body, upper, lower;
      uniform float night, shade, bufferHeight;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx*vec3(.1031,.11369,.13787));
        q += dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float ridge(float x) {
        return .034+.015*sin(x*9.0)+.009*sin(x*23.0+1.5)+.004*sin(x*51.0)+.002*sin(x*92.0);
      }
      void main(){
        float aspect = lens.x;
        float slope = ndc.y*lens.y;
        float dy = slope*view.y-view.x;
        float x = ndc.x*.5;
        float y = dy/(2.0*lens.y*max(view.y,.08));
        vec3 col = haze;
        if(dy >= 0.0){
          float u = x+view.w;
          float fog = smoothstep(0.0,.30,y);
          col = mix(haze,zenith,sqrt(fog));
          float cloud = y+.018*sin(9.0*x)+.008*sin(21.0*x+.7);
          float veil = exp(-42.0*abs(cloud-.13)) + .5*exp(-60.0*abs(cloud-.19));
          col = mix(col,mix(sun,vec3(1.0),shade),veil*.29*(1.0-night));
          if(body.z > .001){
            vec2 grid = vec2(x*aspect,y)*19.0;
            vec2 cell = floor(grid);
            float star = hash(cell);
            vec2 center = .2+.6*vec2(hash(cell+2.0),hash(cell+9.0));
            float point = 1.0-smoothstep(.006,.055,length(fract(grid)-center));
            col += sky*point*smoothstep(.79,1.0,star)*body.z*.55*smoothstep(.04,.15,y);
          }
          float r = length(vec2((x-body.x)*aspect,y-body.y));
          float m = length(vec2((x+.24)*aspect,y-.101));
          float daylight = 1.0-smoothstep(.03,.29,night);
          float horizon = ridge(u);
          float disk = daylight*smoothstep(-.018,.04,body.y)*smoothstep(-.005,.008,y-horizon*.68);
          col = mix(col,mix(sun,vec3(1.0),.44),.48*exp(-10.0*r)*daylight);
          col += sky*.105*exp(-20.0*m)*body.z;
          col = mix(col,vec3(1.0,.987,.92),disk*(1.0-smoothstep(.023,.028,r)));
          col = mix(col,vec3(.85,.91,.98),body.z*(1.0-smoothstep(.026,.030,m)));
          float farHill = 1.0-smoothstep(-.007,.007,y-horizon);
          float hill = 1.0-smoothstep(-.003,.003,y-.62*ridge(1.27*u+1.8));
          vec3 stone = mix(haze*vec3(.61,.66,.75),sky*.32,.42)*(1.0-.88*night);
          col = mix(col,stone,(.27*farHill+.36*hill)*smoothstep(0.0,.025,y));
        } else {
          // Horizontal intersection relative to the car, with bounded distance near infinity.
          vec2 ray = vec2((ndc.x+lens.z)*lens.y*aspect,slope*view.x+view.y);
          vec2 p = ray*(view.z/max(-dy,.025))-vec2(0.0,lens.w);
          vec2 delta = p-vec2(body.x*9.0,1.2);
          float pool = exp(-dot(delta*vec2(.21,.31),delta*vec2(.21,.31)));
          float warm = .18-.09*shade;
          col = ground*(.88+.09*pool)+sun*pool*mix(warm,.057,night);
          col = mix(haze,col,smoothstep(.0,.19,-dy));
        }
        gl_FragColor = vec4(col,1.0);
        #include <colorspace_fragment>
        float v = gl_FragCoord.y/bufferHeight;
        gl_FragColor.rgb += (hash(gl_FragCoord.xy)-.5)/255.0;
        gl_FragColor.rgb = mix(lower,gl_FragColor.rgb,smoothstep(0.0,.18,v));
        gl_FragColor.rgb = mix(upper,gl_FragColor.rgb,smoothstep(0.0,.125,1.0-v));
      }`,
  })
  const mesh = new T.Mesh(geometry,material)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  scene.add(mesh)
  function frameSky(camera: T.PerspectiveCamera, yaw: number, pitch: number) {
    const projection = camera.projectionMatrix.elements
    lens.value.set(camera.aspect,1/projection[5],projection[8],camera.position.z)
    view.value.set(Math.sin(pitch),Math.cos(pitch),camera.position.y,.018*Math.sin(yaw-Math.PI/4))
  }
  return { body, frameSky }
}

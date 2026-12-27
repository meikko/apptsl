import * as T from 'three'
import { model } from './model'

const surfaceVertex = `
  varying vec2 st;
  void main(){
    st = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
  }`
const edgeFade = `
  uniform float bufferHeight;
  float fade(){
    float v = gl_FragCoord.y / bufferHeight;
    return smoothstep(0.0,0.18,v) * smoothstep(0.0,0.125,1.0-v);
  }`
type Scalar = { value: number }
export function drivingRoad(bufferHeight: Scalar, night: Scalar) {
  const offset = { value: 0 }
  const mesh = new T.Mesh(new T.PlaneGeometry(84, 4.8), new T.ShaderMaterial({
    uniforms: { offset, bufferHeight, night }, transparent: true, depthWrite: false,
    vertexShader: surfaceVertex,
    fragmentShader: `
      varying vec2 st;
      uniform float offset, night;
      ${edgeFade}
      void main(){
        vec2 pos = abs(st - 0.5) * vec2(84.0,4.8);
        float dash = abs(fract(((st.x-0.5)*84.0 + offset)/1.65) - 0.5);
        float mark = (1.0-smoothstep(0.27,0.31,dash)) *
                     (1.0-smoothstep(0.012,0.039,abs(pos.y-1.79)));
        float a = (1.0-smoothstep(1.86,2.39,pos.y)) * (1.0-smoothstep(4.0,40.0,pos.x));
        gl_FragColor = vec4(mix(vec3(0.062,0.076,0.095),vec3(0.65,0.72,0.76),mark)*(1.0-.69*night),
                            (0.72+0.21*mark)*a*fade());
        #include <colorspace_fragment>
      }`,
  }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0
  mesh.renderOrder = -5
  const wheels: { pivot: T.Group; radius: number }[] = []
  function attach(root: T.Object3D) {
    for (const name of ['wheel_rl','wheel_rr','wheel_fl','wheel_fr']) {
      const wheel = root.getObjectByName(name)
      if (!wheel?.parent) continue
      let tyre: T.Mesh
      wheel.traverse((part: any) => {
        if (part.material?.name === 'Tire1Mtl') tyre = part
      })
      if (!tyre) continue
      // Model space is Z-up. Rear node origins are ~48 mm above the axles.
      const parent = wheel.parent
      const box = new T.Box3().setFromObject(tyre, true)
      const radius = (box.max.y - box.min.y) / 2
      if (!(radius > 0.33 && radius < 0.36)) continue
      const pivot = new T.Group()
      parent.worldToLocal(box.getCenter(pivot.position))
      parent.add(pivot)
      wheel.position.sub(pivot.position)
      pivot.add(wheel)
      wheels.push({ pivot, radius })
    }
  }
  function step(dt: number) {
    // +X is forward. In rig coordinates the local +Y axle maps to -Z.
    const travel = 3.2 * dt
    offset.value = (offset.value + travel) % 1.65
    for (const { pivot, radius } of wheels)
      pivot.rotation.y = (pivot.rotation.y + travel / radius) % (2 * Math.PI)
  }
  return { mesh, attach, step }
}

export function softenShadow(material: T.MeshBasicMaterial, bufferHeight: Scalar) {
  material.onBeforeCompile = shader => {
    shader.uniforms.bufferHeight = bufferHeight
    shader.fragmentShader = edgeFade + shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= fade();\n#include <opaque_fragment>')
  }
}

export function chargingStation(bufferHeight: Scalar) {
  const group = new T.Group()
  const tint = new T.Color()
  const mint = new T.Color(0x6acbb1), jade = new T.Color(0x249969)
  const olive = new T.Color(0x77ac78), emerald = new T.Color(0x56ddac)
  const timer = { value: 0 }
  const boost = { value: 1 }
  const uniforms = { timer, boost, tint: { value: tint }, bufferHeight }
  const shell = new T.MeshStandardMaterial({ color: 0xe1e4e6, metalness: 0.23, roughness: 0.37 })
  const rubber = new T.MeshStandardMaterial({ color: 0x272d33, roughness: 0.62 })
  const lamp = new T.MeshBasicMaterial({ toneMapped: false })
  // Vertical capsule sections with rounded sides, facing the left rear quarter.
  const post = new T.Group()
  post.position.set(-3.43, 0, -0.95)
  post.rotation.y = 2.12
  group.add(post)
  function part(geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x,y,z)
    post.add(m)
    return m
  }
  part(new T.CylinderGeometry(0.205,0.225,0.075,24),rubber,0,0.038,0)
  part(new T.CylinderGeometry(0.185,0.185,1.22,32),shell,0,0.68,0).scale.z = 0.74
  part(new T.SphereGeometry(0.185,24,12),shell,0,1.285,0).scale.set(1,0.42,0.74)
  part(new T.CylinderGeometry(0.164,0.164,0.38,28),rubber,0,1.035,0.055).scale.z = 0.65
  part(new T.BoxGeometry(0.118,0.018,0.016),lamp,0,1.125,0.162)
  const port = new T.Vector3().fromArray(model.port)
  const axis = new T.Vector3(-0.36,0,-0.93).normalize()
  const plug = new T.Mesh(new T.CylinderGeometry(0.049,0.062,0.195,16),rubber)
  plug.position.copy(port).addScaledVector(axis,0.077)
  plug.quaternion.setFromUnitVectors(group.up,axis)
  group.add(plug)
  const ring = new T.Mesh(new T.TorusGeometry(0.067,0.012,8,32),lamp)
  ring.position.copy(port).addScaledVector(axis,0.035)
  ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis)
  group.add(ring)
  const start = post.localToWorld(new T.Vector3(0,0.88,0.148))
  const path = new T.CatmullRomCurve3([
    start, start.clone().add(new T.Vector3(0.16,-0.09,-0.102)),
    new T.Vector3(-2.89,0.24,-1.32), new T.Vector3(-2.58,0.095,-1.36),
    new T.Vector3(-2.27,0.32,-1.27), port.clone().addScaledVector(axis,0.26),
    port.clone().addScaledVector(axis,0.15),
  ])
  const cable = new T.Mesh(new T.TubeGeometry(path,56,0.023,10,false),rubber)
  group.add(cable)
  const flow = new T.Mesh(new T.TubeGeometry(path,56,0.0245,10,false), new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, vertexShader: surfaceVertex,
    fragmentShader: `
      varying vec2 st;
      uniform float timer, boost;
      uniform vec3 tint;
      void main(){
        float d = abs(fract(2.0*st.x - timer*0.75)-0.5);
        gl_FragColor = vec4(tint*1.45*boost,0.94*(1.0-smoothstep(0.025,0.21,d)));
        #include <colorspace_fragment>
      }`,
  }))
  group.add(flow)
  const waves = new T.Mesh(new T.PlaneGeometry(8.6,5.8),new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, vertexShader: surfaceVertex,
    fragmentShader: `
      varying vec2 st;
      uniform float timer, boost;
      uniform vec3 tint;
      ${edgeFade}
      void main(){
        float r = length(2.0*st-1.0);
        float a = 0.0;
        for(int i=0;i<3;i++){
          float t = fract(timer/3.2+float(i)/3.0);
          float d = abs(r-(0.21+0.75*t));
          a += (1.0-smoothstep(0.0,0.094,d)) * smoothstep(0.0,0.19,t) * (1.0-smoothstep(0.39,1.0,t));
        }
        gl_FragColor = vec4(tint,fade()*boost*(0.40*a+0.10*(1.0-smoothstep(0.37,0.79,r))));
        #include <colorspace_fragment>
      }`,
  }))
  waves.rotation.x = -Math.PI/2
  waves.renderOrder = -4
  waves.position.y = 0
  group.add(waves)
  function step(dt: number, shade: number, night: number) {
    timer.value = (timer.value + dt) % 16
    boost.value = 1 + .32*night
    tint.copy(jade).lerp(shade > 0.5 ? mint : olive, Math.abs(shade*2-1)).lerp(emerald,night)
    lamp.color.copy(tint).multiplyScalar(1.35 + 0.36*Math.sin(timer.value*Math.PI*1.25))
  }
  return { group, step, post }
}

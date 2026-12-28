const optics = `#version 300 es
precision highp float;
const vec2 field = vec2(1700.,1000.);
vec2 coordinates(vec2 p) { return (p+vec2(100.,0.))/field; }
float defocus(vec2 p) {
  // The glass recedes above the diagonal through the focal plane.
  float depth = p.y-614.+.10*p.x;
  return max(0.,abs(depth)-20.) * (depth<0. ? .039 : .034);
}
`;

const vertex = optics + `
vec2 corner() {
  return vec2(gl_VertexID & 1,gl_VertexID >> 1)*2.-1.;
}
`;

const screenVertex = vertex + `
out vec2 position;
void main() {
  vec2 point = corner();
  position = point*.5*field + vec2(750.,500.);
  gl_Position = vec4(point,0.,1.);
}`;

const cityFragment = optics + `
in vec2 position;
uniform float time;
layout(location=0) out vec4 city;
layout(location=1) out vec4 radiance;

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 a = floor(p);
  vec2 b = fract(p);
  b = b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
             mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float bell(vec2 x) { return exp(-dot(x,x)); }
// Keep the light field separate: a defocused disc is not a luminous surface.
vec3 color, lights;
vec2 point;
void lamp(vec2 center, float radius, vec3 tint, vec3 halo, float power) {
  vec2 d = (point-center)/radius;
  float r = length(d);
  float core = 1.-smoothstep(.92,.97,r);
  float rim = 1.-smoothstep(1.075,1.125,r);
  color = mix(color,color*.14+tint,(.42*rim+.58*core)*min(1.,power*3.));
  color += halo*exp(-r*r*.53);
  vec3 spectrum = (tint+halo);
  if (center.y > 580.) {
    spectrum *= spectrum.b > spectrum.r ? vec3(.015,.92,1.) : vec3(1.,.23,.27);
  }
  lights += spectrum*power*exp(-r*r*.33);
}

void main() {
  vec2 p = position;
  vec2 grain = vec2(noise(p*.12),noise(p*.14+53.))-.5;
  vec2 mist = vec2(noise(p*.023+1.),noise(p*.028+34.))-.5;
  float film = noise(p*vec2(.018,.012)+mist*.33+grain*.08);
  vec2 streak = vec2(noise(p*vec2(.011,.029)+mist*.21),noise(p*vec2(.009,.021)+mist*.27+55.))-.5;
  vec2 ridge = streak*exp(-abs(streak)*31.)*vec2(2440.,1470.);
  vec2 ripples = vec2(noise(p*vec2(.036,.16)+mist),noise(p*vec2(.048,.22)+18.+mist))-.5;
  point = p + grain*6. + mist*8. + ripples*vec2(19.,8.) + ridge*smoothstep(.35,.8,film);
  float x = point.x, y = point.y;
  float blue = .82+.21*bell((p-vec2(470.,15.))/vec2(570.,450.))-.24*y*.001;
  color = vec3(.0,.425,.745)*blue;
  float horizon = 398.+clamp((x-103.)*.57,0.,195.);
  float canopy = 164.+max(0.,(1090.-x)*2.7)+.24*max(0.,x-1220.);
  float skyline = min(horizon,canopy) + 108.*mist.x + 39.*grain.y + 85.*(noise(p*.011)-.5);
  float shade = smoothstep(skyline-101.,skyline+86.,y);
  vec3 trees = vec3(.002,.008,.038)+vec3(.007,.03,.067)*noise(p*.018);
  color = mix(color,trees,shade*.98);
  color += vec3(.02,.076,.146)*bell((p-vec2(764.,600.))/vec2(346.,145.));
  vec3 road = vec3(.014,.028,.079)+vec3(.137,.175,.245)*bell((p-vec2(886.,873.))/vec2(462.,147.));
  color = mix(color,road,smoothstep(642.,827.,y));
  lights = vec3(0.);

  float turn = .55*sin(time*.14)+.45*sin(time*.078);
  float brake = .87+.13*cos(time*.91);
  float drift = .7*sin(time*.19)+.3*sin(time*.111);
  vec2 tail = vec2(210.-118.*drift,860.+58.*drift);
  vec2 left = vec2(699.+43.*turn,788.-37.*turn);
  vec2 right = left+vec2(450.-76.*turn,4.);
  float wet = .59+.82*noise(p*vec2(.057,.013)+mist*.19);
  float lane = x+mist.x*21.+grain.x*10.;
  color += wet*vec3(.0,.54,.79)*bell(vec2((lane-530.)/76.,(y-955.)/206.));
  color += wet*vec3(.31,.035,.086)*(bell(vec2((lane-left.x+53.)/113.,(y-918.)/240.))
    + bell(vec2((lane-right.x)/100.,(y-908.)/187.)));
  color += vec3(.11,.014,.032)*bell((p-tail)/vec2(178.,142.));
  color += vec3(.056,.013,.028)*bell((p-vec2(816.,695.))/vec2(486.,96.));

  for (int i=0; i<5; i++) {
    float t = fract(float(i)*.2+time*.018);
    vec2 center = vec2(823.-610.*t*t,637.+167.*t*t);
    float glow = sin(t*3.14159);
    lamp(center,14.+23.*t,vec3(.21,.02,.031),vec3(.11,.0,.013)*glow,.21*glow);
  }
  lamp(vec2(461,539),50.,vec3(.63,.454,.287),vec3(.06,.018,.002),.44);
  lamp(vec2(285,622),50.,vec3(.55,.65,.71),vec3(.13,.16,.17),.47);
  lamp(vec2(922,340),52.,vec3(1.29,.99,.705),vec3(.31,.18,.063),1.7);
  lamp(vec2(915,505),43.,vec3(.65,.46,.32),vec3(.12,.046,.023),.4);
  lamp(vec2(523,653),54.,vec3(.99,1.44,1.57),vec3(.0,.45,.58),1.75);
  lamp(vec2(1140,658),50.,vec3(1.05,1.42,1.6),vec3(.0,.47,.59),1.6);
  lamp(vec2(922,619),60.,vec3(1.06,.27,.0),vec3(.52,.12,.0),1.0);
  lamp(vec2(894,607),43.,vec3(1.,.69,.176),vec3(.15,.06,.0),.5);
  lamp(tail-vec2(65.,61.),45.,vec3(.68,.012,.014),vec3(.38,.0,.025),1.);
  lamp(tail,48.,vec3(1.12,.60,.014),vec3(.62,.10,.01),1.35);
  lamp(tail+vec2(57.,1.),48.,vec3(.92,.34,.0),vec3(.32,.048,.0),.8);
  lamp(left,49.,vec3(1.3,.96,.46)*brake,vec3(.66,.041,.096),1.35);
  lamp(right,50.,vec3(1.4,.93,.46)*brake,vec3(.61,.034,.085),1.35);
  lamp(vec2(74,904),37.,vec3(.02,.24,.35),vec3(.04,.07,.14),.4);
  color *= 1.+(.5*grain.y+.3*ripples.x)*smoothstep(.48,1.,max(color.r,color.g));
  city = vec4(color,1.);
  radiance = vec4(lights,1.);
}`;

const waterVertex = vertex + `
layout(location=0) in vec4 drop;
layout(location=1) in float speed;
out vec2 local;
flat out vec2 shape;
void main() {
  float radius = drop.z;
  float seed = drop.w*96.;
  float aspect = 1.1 + .68*smoothstep(.55,5.,radius) + .27*sin(seed);
  local = corner()*1.45;
  vec2 offset = local*vec2(.9*aspect,1./aspect)*radius;
  offset.y *= 1.+speed*.0009;
  offset.y += offset.x*(-.09+.18*cos(seed*2.1));
  shape = vec2(radius,seed);
  gl_Position = vec4(coordinates(drop.xy+offset)*2.-1.,0.,1.);
}`;

const waterFragment = optics + `
in vec2 local;
flat in vec2 shape;
out float height;
void main() {
  float seed = shape.y;
  vec2 p = local;
  float warp = .09+.135*smoothstep(1.,6.,shape.x);
  p += warp*vec2(sin(3.5*p.y+seed),cos(p.x*3.+seed*2.));
  p.y += .076*sin(p.x*6.+seed);
  p += .025*sin(p.yx*10.+seed*2.7);
  p.x *= 1. - .18*p.y*sin(seed);
  float cap = max(0.,1.-dot(p,p));
  height = shape.x * .31 * cap * (1.22-.22*cap);
}`;

const lensFragment = optics + `
in vec2 position;
uniform sampler2D water;
uniform sampler2D city;
uniform sampler2D radiance;
out vec4 image;
void main() {
  vec2 uv = coordinates(position);
  vec2 stepSize = 1./vec2(textureSize(water,0));
  float height = texture(water,uv).r;
  float left = texture(water,uv-vec2(stepSize.x,0)).r;
  float right = texture(water,uv+vec2(stepSize.x,0)).r;
  float top = texture(water,uv-vec2(0,stepSize.y)).r;
  float bottom = texture(water,uv+vec2(0,stepSize.y)).r;
  vec2 slope = .5*vec2(right-left,bottom-top)/(stepSize*field);
  float wet = smoothstep(.0,.11,height+.14*length(slope));
  vec3 color = texture(city,uv).rgb;
  wet *= mix(.045,1.,smoothstep(245.,485.,position.y)+smoothstep(.9,1.3,color.r)*.8);
  wet = min(1.,wet);
  if (wet>0.) {
    vec2 ray = slope*vec2(565.,323.);
    vec2 hit = coordinates(position+ray);
    vec3 transmitted = texture(city,hit).rgb;
    vec3 light = texture(radiance,hit).rgb;
    float fresnel = smoothstep(.44,1.28,length(slope));
    vec3 sky = vec3(.0,.38,.77)*max(0.,-slope.y);
    vec3 glass = transmitted*.34 + sky*.58;
    glass += texture(radiance,coordinates(position-ray*.78)).rgb * fresnel*.31;
    float strength = max(light.r,max(light.g,light.b));
    vec3 caustic = light*light/(.01+strength);
    glass += caustic*(.78+fresnel)*smoothstep(.09,.42,length(slope));
    glass += pow(max(strength-.68,0.),2.)*vec3(.28,.29,.24);
    glass *= 1.-.52*smoothstep(.55,1.35,max(color.r,color.g));
    glass += vec3(.02,.068,.14)*fresnel;
    color = mix(color,glass,wet);
  }
  image = vec4(color,1.);
}`;

const viewVertex = vertex + `
uniform vec2 view;
vec2 viewCenter() { return vec2(750.,500.+.22*(1000.-view.y)); }
`;

const focusVertex = viewVertex + `
out vec2 position;
void main() {
  vec2 point = corner();
  position = viewCenter()+point*vec2(.5,-.5)*view;
  gl_Position = vec4(point,0.,1.);
}`;

const focusFragment = optics + `
in vec2 position;
uniform sampler2D lens;
out vec4 image;
void main() {
  float blur = defocus(position)*.33;
  vec2 uv = coordinates(position);
  float scale = float(textureSize(lens,0).y)/1000.;
  float level = max(0.,log2(max(fwidth(position.y),blur*.52)*scale));
  vec3 color = textureLod(lens,uv,level).rgb;
  if (blur>.25) {
    vec2 offset = vec2(blur*.72,0.);
    for(int i=0;i<8;i++) {
      color += textureLod(lens,uv+offset/field,level).rgb;
      offset = mat2(.7071,-.7071,.7071,.7071)*offset;
    }
    color /= 9.;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  vec3 halo = textureLod(lens,uv,5.6).rgb;
  color += .21*max(vec3(0.),halo-.44)*halo;
  color *= 1. - .076*smoothstep(530.,875.,position.y);
  color = mix(vec3(dot(color,vec3(.27,.53,.20))),color,1.046);
  color = (color-.28)*1.066+.28;
  image = vec4(color+.032*(grain-.5),1.);
}`;

const glintVertex = viewVertex + `
layout(location=0) in vec4 drop;
uniform sampler2D radiance;
out vec2 local;
flat out vec3 tint;
flat out vec3 shape;
void main() {
  vec2 p = drop.xy;
  float seed = drop.w*428.;
  float blur = defocus(p);
  float radius = drop.z;
  float size = blur*(.46+.76*fract(seed))+.44*radius;
  vec2 direction = vec2(cos(seed),sin(seed));
  vec2 ray = direction*vec2(270.,325.)*fract(seed*7.9);
  ray.y += 52.;
  vec3 light = textureLod(radiance,coordinates(p+ray),0.).rgb;
  float peak = max(max(light.r,light.g),light.b);
  vec3 hue = light/(.001+peak);
  hue *= hue;
  hue *= mix(vec3(1.,.08,.32),vec3(.18,.95,1.),smoothstep(.0,.4,hue.b));
  if (p.y+ray.y<555.) hue = vec3(1.,.54,.25);
  if (p.y<400. && p.x<797.) hue = mix(vec3(.02,.51,1.),vec3(1.,.12,.28),smoothstep(391.,735.,p.x+ray.x*.61));
  float warmth = smoothstep(.0,.68,hue.r-hue.b)*smoothstep(495.,590.,p.y);
  hue.gb += warmth*(vec2(.18,.15+.19*fract(seed*2.1))+vec2(.17,-.12)*cos(seed*1.31));
  float power = min(1.,peak*1.04) * (.21+.91*fract(seed*1.451));
  power *= mix(.01,1.05,smoothstep(67.,284.,p.y))+.53*smoothstep(370.,615.,p.y);
  power *= min(1.,radius*radius*4./max(size,1.));
  tint = hue*power;
  local = corner()*1.23;
  shape = vec3(seed,blur,fract(seed*3.383));
  vec2 offset = local*size*vec2(1.,.68+.3*fract(seed*2.7));
  p += offset + direction*radius*.58;
  gl_Position = vec4((p-viewCenter())/view*vec2(2.,-2.),0.,1.);
  if (power<.017 || blur<.35) gl_Position = vec4(-2.,-2.,0.,1.);
}`;

const glintFragment = optics + `
in vec2 local;
flat in vec3 tint;
flat in vec3 shape;
out vec4 image;
void main() {
  float seed = shape.x;
  vec2 p = local;
  float a = atan(p.y,p.x);
  float r = length(p)*(1.+.035*cos(7.*a+seed)+.06*sin(3.*a-seed));
  float angle = seed+1.47*sin(seed*2.35);
  vec2 axis = vec2(cos(angle),sin(angle));
  float cut = length(p+axis*(.08+.79*shape.z));
  float edge = 1.-smoothstep(.82-.41*fract(seed*3.)-.18*smoothstep(5.,17.,shape.y),1.,r);
  float crescent = smoothstep(.91,1.17,cut);
  float shine = .16 + .14*smoothstep(.62,.85,r) + crescent*(.43+shape.z);
  shine *= .35+1.05*fract(seed*37.);
  image = vec4(tint*shine*edge,1.);
}`;

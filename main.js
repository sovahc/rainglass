const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2',{alpha:false, antialias:false});
if (!gl || !gl.getExtension('EXT_color_buffer_float')) {
  document.body.style.color = 'white';
  document.body.textContent = 'Rain Glass requires WebGL 2 with floating-point render targets.';
  throw new Error(document.body.textContent);
}

function program(vertex, fragment) {
  const result = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(result,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,vertex);
  attach(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(result);
  if (!gl.getProgramParameter(result,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
  return result;
}

function target(scale, formats, mipmaps = false) {
  const width = 1700*scale;
  const height = 1000*scale;
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  const textures = formats.map((format,i) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    const levels = mipmaps ? 1+Math.floor(Math.log2(width)) : 1;
    gl.texStorage2D(gl.TEXTURE_2D,levels,format,width,height);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,texture,0);
    return texture;
  });
  gl.drawBuffers(textures.map((_,i) => gl.COLOR_ATTACHMENT0+i));
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete framebuffer');
  return {frame,width,height,textures};
}

function begin(pass, surface) {
  gl.bindFramebuffer(gl.FRAMEBUFFER,surface.frame);
  gl.viewport(0,0,surface.width,surface.height);
  gl.useProgram(pass);
}
function connect(pass, name, texture, unit) {
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.uniform1i(gl.getUniformLocation(pass,name),unit);
}

const street = program(screenVertex,cityFragment);
const surface = program(waterVertex,waterFragment);
const refract = program(screenVertex,lensFragment);
const focus = program(focusVertex,focusFragment);
const glints = program(glintVertex,glintFragment);
const city = target(1,[gl.RGBA16F,gl.RGBA16F]);
const water = target(2,[gl.R16F]);
const lens = target(2,[gl.RGBA16F],true);
const screenView = {frame:null};
const rain = makeRain();
const instances = gl.createVertexArray();
gl.bindVertexArray(instances);
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0);
gl.vertexAttribDivisor(0,1);
gl.enableVertexAttribArray(1);
gl.vertexAttribPointer(1,1,gl.FLOAT,false,20,16);
gl.vertexAttribDivisor(1,1);
gl.bindVertexArray(null);
let data = new Float32Array(0);
function drawWater() {
  if (data.length < rain.drops.size*5) data = new Float32Array(rain.drops.size*6);
  let i = 0;
  for (const drop of rain.drops) {
    data[i++] = drop.x;
    data[i++] = drop.y;
    data[i++] = contactRadius(drop.radius);
    data[i++] = drop.shape;
    data[i++] = drop.speed;
  }
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW,0,i);
  begin(surface,water);
  gl.clear(gl.COLOR_BUFFER_BIT);
  drawDrops();
}

function drawDrops() {
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  gl.bindVertexArray(instances);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,rain.drops.size);
  gl.bindVertexArray(null);
  gl.disable(gl.BLEND);
}

let view;
function resize() {
  screenView.width = canvas.width = Math.round(innerWidth*devicePixelRatio);
  screenView.height = canvas.height = Math.round(innerHeight*devicePixelRatio);
  const aspect = innerWidth/innerHeight;
  const width = Math.min(1700,Math.sqrt(1500000*aspect),1000*aspect);
  view = [width,width/aspect];
}
let elapsed = 0;
function render(seconds) {
  while (elapsed+1/60 <= seconds) {
    rain.advance(1/60);
    elapsed += 1/60;
  }
  drawWater();
  begin(street,city);
  gl.uniform1f(gl.getUniformLocation(street,'time'),seconds);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  begin(refract,lens);
  connect(refract,'city',city.textures[0],0);
  connect(refract,'radiance',city.textures[1],1);
  connect(refract,'water',water.textures[0],2);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  begin(focus,screenView);
  connect(focus,'lens',lens.textures[0],3);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform2fv(gl.getUniformLocation(focus,'view'),view);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  begin(glints,screenView);
  connect(glints,'radiance',city.textures[1],1);
  gl.uniform2fv(gl.getUniformLocation(glints,'view'),view);
  drawDrops();
}

resize();
window.addEventListener('resize',resize);
if (new URLSearchParams(location.search).has('still')) {
  window.frameReady = render;
  render(0);
} else {
  let last;
  let clock = 0;
  function animate(time) {
    clock += Math.min(.1,(time-(last ?? time))/1000);
    last = time;
    render(clock);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

// Positions use the same 1700 × 1000 field as the lens, including the side margins.
function makeRain() {
  let seed = 93751;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const drops = new Set();
  const flowing = new Set();
  const cellSize = 24;
  const columns = 80;
  const cells = Array.from({length: columns*48}, () => new Set());
  function cell(x, y) {
    return cells[Math.floor((y+72)/cellSize)*columns + Math.floor((x+180)/cellSize)];
  }

  function remove(drop) {
    drops.delete(drop);
    flowing.delete(drop);
    drop.cell.delete(drop);
  }

  function absorb(drop) {
    const {x,y,radius} = drop;
    const reach = 1.5*radius + 14;
    // A pinned bead shifts toward the center of mass; runoff carries its momentum.
    let mass = radius**3;
    for (let j = y-reach; j <= y+reach+cellSize; j += cellSize) {
      for (let i = x-reach; i <= x+reach+cellSize; i += cellSize) {
        for (const other of cell(i,j) ?? []) {
          if (other === drop) continue;
          const dx = (x-other.x)*.69;
          const dy = (y-other.y)*1.36;
          if (dx*dx + dy*dy > (.83*(radius+other.radius))**2) continue;
          const added = other.radius**3;
          mass += added;
          if (!drop.speed || other.speed) {
            drop.x += (other.x-drop.x)*added/mass;
            drop.y += (other.y-drop.y)*added/mass;
            if (other.radius > radius) drop.shape = other.shape;
            drop.speed = Math.max(drop.speed,other.speed);
          } else {
            drop.drift += (other.x-x)*added/mass*7;
          }
          remove(other);
        }
      }
    }
    drop.radius = Math.min(15,Math.cbrt(mass));
    if (drop.speed || drop.radius > 9.6) flowing.add(drop);
    const next = cell(drop.x,drop.y);
    if (next !== drop.cell) {
      drop.cell?.delete(drop);
      drop.cell = next;
      next.add(drop);
    }
  }

  function deposit(x, y, radius) {
    const drop = {x,y,radius,shape:random(),speed:0,drift:0,travel:0};
    drops.add(drop);
    absorb(drop);
  }

  function sprinkle() {
    const x = random()*1740-120;
    const y = random()*1040-20;
    const radius = .43 + 1.66*random()**2 + 7.6*random()**30;
    deposit(x,y,radius);
    const count = Math.floor(random()**3*16);
    const spread = 8+random()*42;
    for (let i = 0; i < count; i++) {
      deposit(x+(random()-.5)*spread,y+(random()-.5)*spread,.38+1.55*random()**3);
    }
  }

  function flow(seconds) {
    for (const drop of flowing) {
      drop.speed += (Math.max(0,drop.radius-6)*64-drop.speed)*seconds*3;
      const distance = drop.speed*seconds;
      drop.drift += (-drop.drift*6 + (random()-.5)*drop.speed*13)*seconds;
      drop.x += drop.drift*seconds + distance*(.13*Math.sin(drop.y*.067+drop.shape*90)-.045);
      drop.y += distance;
      if (drop.y > 1020 || drop.x < -138 || drop.x > 1638) {
        remove(drop);
        continue;
      }
      drop.travel += distance;
      drop.radius -= distance*.011;
      absorb(drop);
      if (drop.travel > 9 && distance > 0) {
        drop.travel = random()*5;
        deposit(drop.x+(random()-.5)*drop.radius*1.6,drop.y-drop.radius-6,.5+random()**2*2.7);
      }
      if (drop.radius <= 6.3) {
        flowing.delete(drop);
        drop.speed = 0;
      }
    }
  }

  for (let i = 0; i < 23300; i++) sprinkle();
  deposit(738,248,14);
  for (let i = 0; i < 300; i++) flow(1/60);

  let arrivals = 0;
  let nextRun = 1.5;
  function advance(seconds) {
    arrivals += seconds*100;
    while (arrivals >= 1) {
      arrivals--;
      sprinkle();
    }
    nextRun -= seconds;
    if (nextRun <= 0) {
      deposit(random()*1580-40,random()**2*640-15,10+random()*4);
      nextRun = 1.8+random()*4;
    }
    flow(seconds);
  }

  return {drops,advance};
}

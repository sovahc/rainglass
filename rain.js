// Extra volume thickens large drops more than it widens their contact patch.
function contactRadius(radius) {
  if (radius <= 4) return radius;
  const extra = radius-4;
  return 4 + extra/(1+.16*extra);
}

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

  const firstSlip = 3.8;
  const runoff = 7.8;
  function checkGrip(drop) {
    // Each new contact patch can hold a different volume of water.
    const grip = firstSlip + (runoff-firstSlip)*Math.sqrt(random());
    if (drop.radius < grip) {
      flowing.delete(drop);
      drop.speed = 0;
      drop.drift = 0;
    } else {
      if (!drop.speed) drop.speed = 18;
      drop.remaining = 5+random()*11;
      flowing.add(drop);
    }
  }

  function absorb(drop) {
    const {x,y,radius} = drop;
    const contact = contactRadius(radius);
    const reach = 1.15*contact + 14;
    // A pinned bead shifts toward the center of mass; runoff carries its momentum.
    let mass = radius**3;
    for (let j = y-reach; j <= y+reach+cellSize; j += cellSize) {
      for (let i = x-reach; i <= x+reach+cellSize; i += cellSize) {
        for (const other of cell(i,j) ?? []) {
          if (other === drop) continue;
          const dx = (x-other.x)*.77;
          const dy = (y-other.y)*1.36;
          if (dx*dx + dy*dy > (.83*(contact+contactRadius(other.radius)))**2) continue;
          const added = other.radius**3;
          mass += added;
          if (!drop.speed || other.speed) {
            drop.x += (other.x-drop.x)*added/mass;
            drop.y += (other.y-drop.y)*added/mass;
            if (other.radius > radius) drop.shape = other.shape;
            if (other.speed > drop.speed) {
              drop.speed = other.speed;
              drop.drift = other.drift;
              drop.remaining = other.remaining;
              flowing.add(drop);
            }
          } else {
            drop.drift += (other.x-x)*added/mass*7;
          }
          remove(other);
        }
      }
    }
    if (mass > radius**3) {
      drop.radius = Math.cbrt(mass);
      if (!drop.speed && drop.radius >= firstSlip) checkGrip(drop);
    }
    const next = cell(drop.x,drop.y);
    if (next !== drop.cell) {
      drop.cell?.delete(drop);
      drop.cell = next;
      next.add(drop);
    }
  }

  function deposit(x, y, radius) {
    const drop = {x,y,radius,shape:random(),speed:0,drift:0,remaining:0};
    drops.add(drop);
    absorb(drop);
  }

  function sprinkle() {
    const x = random()*1740-120;
    const y = random()*1040-20;
    const radius = .43 + 1.66*random()**2 + 5.35*random()**22;
    deposit(x,y,radius);
    const count = Math.floor(random()**3*16);
    const spread = 8+random()*42;
    for (let i = 0; i < count; i++) {
      deposit(x+(random()-.5)*spread,y+(random()-.5)*spread,.38+1.55*random()**3);
    }
  }

  function flow(seconds) {
    for (const drop of flowing) {
      const force = Math.min(1,drop.radius/runoff);
      drop.speed += (1100*force*force - drop.speed*1.35)*seconds;
      drop.drift += (-drop.drift*6 + (random()-.5)*drop.speed*13)*seconds;
      // A fast bead must not skip over smaller ones between frames.
      const steps = Math.ceil(drop.speed*seconds/5);
      const distance = drop.speed*seconds/steps;
      for (let i = 0; i < steps; i++) {
        const lateral = drop.drift*seconds/steps + distance*(.13*Math.sin(drop.y*.067+drop.shape*90)-.045);
        drop.x += lateral/(1+(drop.radius/4)**3);
        drop.y += distance;
        if (drop.y > 1020 || drop.x < -138 || drop.x > 1638) {
          remove(drop);
          break;
        }
        absorb(drop);
        drop.remaining -= distance;
        if (drop.remaining > 0) continue;
        checkGrip(drop);
        if (!drop.speed) break;
        const bead = .5+random()**2*2.7;
        if (drop.radius**3 > runoff**3 + bead**3) {
          drop.radius = Math.cbrt(drop.radius**3 - bead**3);
          const contact = contactRadius(drop.radius);
          deposit(drop.x+(random()-.5)*contact*1.45,drop.y-contact-6,bead);
        }
      }
    }
  }

  for (let i = 0; i < 23300; i++) sprinkle();
  for (let i = 0; i < 300; i++) flow(1/60);

  let arrivals = 0;
  function advance(seconds) {
    arrivals += seconds*100;
    while (arrivals >= 1) {
      arrivals--;
      sprinkle();
    }
    flow(seconds);
  }

  return {drops,advance};
}

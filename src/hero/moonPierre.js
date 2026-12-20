import * as T from 'three';

// Local units are lunar radii. The moon itself is a camera-facing plane.
export function makeMoonPierre(moon) {
  const landing = new T.Group();
  const suit = new T.Group();
  landing.add(suit);
  moon.add(landing);
  landing.position.set(-.027, .174, .052);
  landing.rotation.z = .15;
  suit.rotation.y = .22;

  // Keep the suit lit beyond the sea fog, without lighting the desk.
  const paint = color => new T.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: .62, roughness: .48, fog: false,
  });
  const white = paint(0xf5f6ff), silver = paint(0x899fca), blue = paint(0x2879ed);
  const dark = paint(0x0b2050), gold = paint(0xffaa32), red = paint(0xff582e);
  const sphere = new T.SphereGeometry(1, 32, 20);
  function part(parent, geometry, material, x, y, z, w = 1, h = 1, d = 1) {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    parent.add(obj);
    return obj;
  }
  const box = new T.BoxGeometry();
  part(suit, box, silver, 0, .35, -.19, .45, .46, .22);
  part(suit, sphere, white, 0, .34, 0, .265, .32, .24);
  part(suit, box, dark, 0, .32, .234, .245, .115, .034);
  part(suit, box, red, -.056, .32, .255, .075, .058, .018);
  part(suit, sphere, gold, .053, .32, .254, .027, .027, .016);
  for (const side of [-1, 1]) {
    const x = side * .138;
    part(suit, sphere, dark, x, .03, .065, .134, .05, .187);
    part(suit, sphere, white, x, .092, .066, .13, .102, .18);
    part(suit, sphere, red, x, .157, .044, .12, .044, .128);
    part(suit, sphere, silver, side * .36, .76, 0, .076, .14, .12);
  }

  const helmet = new T.Group();
  helmet.position.y = .775;
  suit.add(helmet);
  part(helmet, sphere, white, 0, 0, 0, .393, .41, .367);
  part(helmet, sphere, gold, 0, 0, .16, .351, .356, .272);
  part(helmet, sphere, dark, 0, 0, .186, .325, .332, .262);
  part(helmet, sphere, blue, 0, -.024, .242, .28, .29, .243);
  for (const side of [-1, 1]) {
    const eye = part(helmet, new T.CapsuleGeometry(.034, .084, 6, 12), white, side * .103, .023, .46);
    eye.rotation.y = side * .32;
  }
  const smile = part(helmet, new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI/2, Math.PI/2),
    dark, 0, -.082, .474, .074, .064, .019);
  smile.rotation.x = .18;
  part(helmet, sphere, white, -.207, .19, .348, .027, .072, .029).rotation.z = -.72;

  // A planted flag keeps Pierre's familiar armless silhouette.
  const flag = new T.Group();
  landing.add(flag);
  flag.position.set(.56, -.17, 0);
  flag.rotation.z = -.34;
  part(flag, new T.CylinderGeometry(.015, .015, .98), silver, 0, .47, 0);
  part(flag, sphere, gold, 0, .97, 0, .031, .031, .031);
  part(flag, box, blue, .19, .794, 0, .38, .238, .018);
  const mark = part(flag, new T.CapsuleGeometry(.067, .055, 6, 12), white, .19, .794, .015, 1, 1, .12);
  mark.rotation.z = -.21;
  for (const side of [-1, 1]) {
    part(mark, new T.CapsuleGeometry(.012, .032, 4, 8), dark, side * .023, .024, .07);
  }

  return (amount, time) => {
    landing.visible = amount > .3;
    landing.scale.setScalar(.18 * T.MathUtils.smoothstep(amount, .3, .92));
    helmet.rotation.z = -.095 + Math.sin(time * 1.6) * .056;
  };
}

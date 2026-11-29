// three.js placement maths for modular parts. Only import this from code that is
// already part of the lazily loaded 3D scene.
//
// Conventions
// - Rotations are Euler angles in degrees, applied in X, Y, Z order.
// - A socket (on the parent) and an anchor (on the child) are both "frames". The
//   child is moved so its anchor frame lands exactly on the socket frame.
// - Frame +Y is the direction a part pulls out of its socket (the surface normal).
// - Positions are written in each part's own model units. They are multiplied by
//   that part's scale (model_scale) so the numbers match what you see in the model.
import * as THREE from 'three';
import { num, vec3 } from './items';

export const DEG = Math.PI / 180;

export const partScale = (part) => {
  const scale = num(part?.model_scale, 1);
  return scale > 0 ? scale : 1;
};

export const frameMatrix = (position, rotationDeg, scale = 1) => {
  const [px, py, pz] = vec3(position);
  const [rx, ry, rz] = vec3(rotationDeg);
  const quaternion = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(rx * DEG, ry * DEG, rz * DEG, 'XYZ')
  );
  return new THREE.Matrix4().compose(
    new THREE.Vector3(px * scale, py * scale, pz * scale),
    quaternion,
    new THREE.Vector3(1, 1, 1)
  );
};

const toPlacement = (matrix) => {
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  matrix.decompose(position, quaternion, new THREE.Vector3());
  return { position: position.toArray(), quaternion: quaternion.toArray() };
};

// Child plugs into a socket on its parent.
export const placeOnSocket = (socket, parentPart, childPart) => {
  const socketFrame = frameMatrix(socket.position, socket.rotation, partScale(parentPart));
  const anchorFrame = frameMatrix(
    childPart?.anchor?.position,
    childPart?.anchor?.rotation,
    partScale(childPart)
  ).invert();
  return toPlacement(socketFrame.multiply(anchorFrame));
};

// Root item placed directly in the scene. `offset.free` ignores the anchor (used
// when a single part is shown on its own).
export const placeAtRoot = (offset, part) => {
  const [x, y, z] = vec3(offset?.position);
  const translate = new THREE.Matrix4().makeTranslation(x, y, z);
  const turn = new THREE.Matrix4().makeRotationY(num(offset?.rotation_y) * DEG);
  const placement = translate.multiply(turn);

  if (!offset?.free && part?.anchor) {
    const anchorFrame = frameMatrix(
      part.anchor.position,
      part.anchor.rotation,
      partScale(part)
    ).invert();
    placement.multiply(anchorFrame);
  }
  return toPlacement(placement);
};

// Direction (in the parent's frame) a child moves along in the exploded view.
export const socketNormal = (socket) => {
  const [rx, ry, rz] = vec3(socket?.rotation);
  const quaternion = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(rx * DEG, ry * DEG, rz * DEG, 'XYZ')
  );
  return new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion).toArray();
};

export const socketQuaternion = (socket) => {
  const [rx, ry, rz] = vec3(socket?.rotation);
  return new THREE.Quaternion()
    .setFromEuler(new THREE.Euler(rx * DEG, ry * DEG, rz * DEG, 'XYZ'))
    .toArray();
};

// Turns the flat list of scene items into a tree of placed nodes.
export const buildTree = (items) => {
  const nodes = new Map(items.map((item) => [
    item.key,
    { item, part: item.part, children: [], placement: null, socket: null },
  ]));
  const roots = [];

  nodes.forEach((node) => {
    const { item } = node;
    if (!item.parentKey) {
      node.placement = placeAtRoot(item.offset, node.part);
      roots.push(node);
      return;
    }

    const parent = nodes.get(item.parentKey);
    if (!parent) return;

    const socket = (parent.part?.sockets || []).find((entry) => entry.name === item.socketName);
    node.socket = socket || null;
    node.placement = socket
      ? placeOnSocket(socket, parent.part, node.part)
      : { position: [0, 0, 0], quaternion: [0, 0, 0, 1] };
    parent.children.push(node);
  });

  return roots;
};

// Turns a click on a model into a socket (or plug-in point) placement for the manager.
//   event       a react-three-fiber pointer event (point, face, object, ray)
//   modelGroup  the group that holds the model, so its local space is the model's own units
// Returns { position, rotation } in model units and degrees, or null. The rotation turns the
// frame's +Y axis to the surface normal at the click, matching how sockets are used.
export const placementFromHit = (event, modelGroup) => {
  if (!event?.point || !modelGroup) return null;

  const position = modelGroup.worldToLocal(event.point.clone());

  const normal = event.face?.normal && event.object
    ? event.face.normal.clone().transformDirection(event.object.matrixWorld)
    : new THREE.Vector3(0, 1, 0);
  // A face seen from behind (double-sided or inside-out models): point the normal toward the camera.
  if (event.ray && normal.dot(event.ray.direction) > 0) normal.negate();

  const toLocal = modelGroup.getWorldQuaternion(new THREE.Quaternion()).invert();
  normal.applyQuaternion(toLocal).normalize();

  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
  const euler = new THREE.Euler().setFromQuaternion(turn, 'XYZ');

  const round = (value) => Math.round(value * 10000) / 10000;
  return {
    position: [position.x, position.y, position.z].map(round),
    rotation: [euler.x / DEG, euler.y / DEG, euler.z / DEG].map(round),
  };
};

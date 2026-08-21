/**
 * ExplodeAnimationController.js
 * Drives the exploded / reassembled view of the robotics assembly
 * based on scroll progress through the Experience section.
 * More dramatic separation + rotation for a premium feel.
 */

import * as THREE from "three";

export class ExplodeAnimationController {
  /**
   * @param {SceneManager} sceneManager
   */
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.parts = sceneManager.parts || [];
    this.explodeAmount = 0;
    this.targetAmount = 0;
  }

  /**
   * Experience / robotics window: assemble → full explode → reassemble
   */
  setProgress(globalProgress) {
    const start = 0.14;
    const peak = 0.28;
    const end = 0.46;

    let amount = 0;
    if (globalProgress >= start && globalProgress <= end) {
      if (globalProgress < peak) {
        amount = (globalProgress - start) / (peak - start);
      } else {
        amount = 1 - (globalProgress - peak) / (end - peak);
      }
      // Smoothstep
      amount = amount * amount * (3 - 2 * amount);
    }
    this.targetAmount = THREE.MathUtils.clamp(amount, 0, 1);
  }

  update(dt) {
    // Snappy but smooth
    this.explodeAmount += (this.targetAmount - this.explodeAmount) * Math.min(1, dt * 6.5);

    const t = this.explodeAmount;

    for (const part of this.parts) {
      if (!part.mesh || !part.origin || !part.explodeDir) continue;

      const offset = part.explodeDir
        .clone()
        .multiplyScalar(part.explodeDist * t * 1.15);

      // Extra vertical lift for drama
      offset.y += t * 0.35;

      part.mesh.position.copy(part.origin).add(offset);

      // Scale + multi-axis rotation
      const s = 1 + t * 0.08;
      part.mesh.scale.setScalar(s);

      part.mesh.rotation.x = t * 0.35 * (part.explodeDir.x * 2 || 0.4);
      part.mesh.rotation.y = t * 0.25 * (part.explodeDir.y || 0.3);
      part.mesh.rotation.z = t * 0.3 * (part.explodeDir.z * 2 || 0.25);
    }

    // Whole group: slight scale when exploded
    if (this.sceneManager.roboticsGroup) {
      const gScale = 1 + t * 0.18;
      this.sceneManager.roboticsGroup.scale.setScalar(gScale);
    }
  }
}

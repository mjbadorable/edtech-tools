'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Timer,
  TorusKnotGeometry,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** How far the knot leans toward the pointer, in radians. */
const LOOK_YAW = 0.55;
const LOOK_PITCH = 0.35;
/** Exponential follow speed; higher = snappier. Frame-rate independent. */
const FOLLOW = 3.2;

/**
 * A glossy iridescent torus knot that floats and turns toward the pointer,
 * lit only by a soft room environment. Decorative: hidden from assistive tech.
 */
export default function HeroKnotScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return; // No WebGL: the hero simply shows no knot.
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    scene.environment = envTarget.texture;
    room.dispose();
    pmrem.dispose();

    const camera = new PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 9);

    const geometry = new TorusKnotGeometry(1.05, 0.3, 360, 56, 2, 3);
    // Iridescence reads best on a dark, glossy dielectric (beetle shell / oil film):
    // on a bright metal the base reflectance is already ~1 and the thin film barely shifts it.
    // Polished gold on the crimson hero field; a thin iridescent film adds a rose shift at
    // grazing angles. (A dielectric with tinted specular read as flat pink, so gold is the metal.)
    const material = new MeshPhysicalMaterial({
      color: 0xf0b545,
      metalness: 1,
      roughness: 0.2,
      iridescence: 0.35,
      iridescenceIOR: 1.5,
      // Without a thickness map three.js uses the range's max as the film thickness.
      iridescenceThicknessRange: [100, 480],
      envMapIntensity: 1.25,
    });
    const knot = new Mesh(geometry, material);

    // Outer group turns toward the pointer; the knot spins slowly inside it.
    const look = new Group();
    look.add(knot);
    scene.add(look);

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const target = { x: 0, y: 0 };

    function resize() {
      const { width, height } = host!.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (reduceMotion.matches) renderer.render(scene, camera);
    }

    function onPointerMove(e: PointerEvent) {
      const r = host!.getBoundingClientRect();
      // Normalise relative to the knot's centre; clamp so far-away pointers don't over-rotate.
      const nx = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2);
      const ny = (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2);
      target.x = Math.max(-1, Math.min(1, nx));
      target.y = Math.max(-1, Math.min(1, ny));
    }

    const timer = new Timer();
    timer.connect(document);
    let elapsed = 0;
    let frame = 0;
    let visible = true;
    let firstFrame = true;

    function tick(time?: number) {
      timer.update(time);
      const dt = Math.min(timer.getDelta(), 0.05);
      elapsed += dt;

      const follow = 1 - Math.exp(-FOLLOW * dt);
      look.rotation.y += (target.x * LOOK_YAW - look.rotation.y) * follow;
      look.rotation.x += (target.y * LOOK_PITCH - look.rotation.x) * follow;

      knot.position.y = Math.sin(elapsed * 0.9) * 0.14;
      knot.rotation.z = Math.sin(elapsed * 0.45) * 0.08;
      knot.rotation.y += dt * 0.16;

      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        setReady(true);
      }
      frame = requestAnimationFrame(tick);
    }

    function start() {
      if (frame || reduceMotion.matches || !visible || document.hidden) return;
      timer.reset();
      frame = requestAnimationFrame(tick);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function renderStill() {
      stop();
      look.rotation.set(0, 0, 0);
      knot.position.y = 0;
      knot.rotation.set(0, 0.35, 0);
      renderer.render(scene, camera);
      setReady(true);
    }

    function onMotionPreference() {
      if (reduceMotion.matches) renderStill();
      else start();
    }

    function onVisibility() {
      if (document.hidden) stop();
      else start();
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(host);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    reduceMotion.addEventListener('change', onMotionPreference);

    if (reduceMotion.matches) renderStill();
    else start();

    return () => {
      stop();
      io.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      reduceMotion.removeEventListener('change', onMotionPreference);
      timer.dispose();
      geometry.dispose();
      material.dispose();
      envTarget.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={`h-full w-full transition-opacity duration-700 ease-out ${ready ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}

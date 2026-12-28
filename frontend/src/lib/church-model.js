// Photo-referenced Blender reconstruction. The only remote load is the local GLB.
// Render only after user input/resize; the home page never runs an animation loop.
export const CHURCH_MODEL_URL = "/models/rinegetan-church.glb";
const ANGLE_LIMIT = 0.72; // front & both sides; the unobserved rear is not presented as factual
const INITIAL_ANGLE = 0;
const DEFAULT_ZOOM = 1;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function disposeTree(root) {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    root.traverse((child) => {
        if (!child.isMesh) return;
        geometries.add(child.geometry);
        for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
            materials.add(material);
            for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
        }
    });
    for (const texture of textures) texture.dispose();
    for (const material of materials) material.dispose();
    for (const geometry of geometries) geometry.dispose();
}

/** Load the real glTF exterior and retain the existing keyboard, pointer and +/- controls. */
export async function startModel(T, canvas, modelSrc = CHURCH_MODEL_URL) {
    const renderer = new T.WebGLRenderer({ canvas, alpha: false, antialias: true });
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, 0.1, 100);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.AgXToneMapping;
    renderer.toneMappingExposure = 1.3;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene.background = new T.Color(0xd4e2eb);

    let model;
    try {
        const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
        const gltf = await new GLTFLoader().loadAsync(modelSrc);
        model = gltf.scene;
        model.traverse((child) => {
            if (!child.isMesh) return;
            child.castShadow = true;
            child.receiveShadow = true;
            // Photographic textures already contain their real light and color.
            // Never tone-map them or add synthetic shading that changes their appearance.
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const material of mats) if (material.isMeshBasicMaterial) material.toneMapped = false;
        });
        scene.add(model);
        // Continue the real reference surface beyond the cropped parcel so the
        // building does not float against the sky in the front-on camera.
        for (const [name, width, depth, z, height, fallback] of [
            ["grass", 70, 70, 0, -0.255, 0x68764b],
            ["road", 70, 35, 28.6, -0.245, 0x79766f],
        ]) {
            const source = model.getObjectByName(name)?.material;
            const map = source?.map?.clone();
            if (map) {
                map.wrapS = map.wrapT = T.RepeatWrapping;
                map.repeat.set(width / 3, depth / 3);
                map.needsUpdate = true;
            }
            const ground = new T.Mesh(new T.PlaneGeometry(width, depth), new T.MeshBasicMaterial({
                color: map ? 0xffffff : fallback, map: map ?? null, toneMapped: false,
            }));
            ground.rotation.x = -Math.PI / 2;
            ground.position.set(0, height, z);
            scene.add(ground);
        }
    } catch (error) {
        if (model) disposeTree(model);
        renderer.dispose();
        throw error;
    }

    scene.add(new T.HemisphereLight(0xe6f1ff, 0xaaa38d, 1.65));
    const sun = new T.DirectionalLight(0xfff3df, 2.65);
    sun.position.set(-12, 20, 13);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 18, bottom: -16, near: 1, far: 65 });
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3;
    scene.add(sun);

    let angle = INITIAL_ANGLE, zoom = DEFAULT_ZOOM, start = null, disposed = false;
    const target = new T.Vector3(0, 5.35, -0.1);
    function draw() {
        if (disposed) return;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.zoom = zoom;
        camera.position.set(34 * Math.sin(angle), 3.7 + Math.abs(angle) * 6.5, 34 * Math.cos(angle));
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
    }
    function rotate(value) { angle = clamp(value, -ANGLE_LIMIT, ANGLE_LIMIT); draw(); }
    canvas.onpointerdown = (event) => {
        start = [angle, event.clientX];
        canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove = (event) => {
        if (start) rotate(start[0] + (event.clientX - start[1]) * 0.005);
    };
    canvas.onlostpointercapture = () => { start = null; };
    canvas.onpointercancel = () => { start = null; };
    canvas.onkeydown = (event) => {
        if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
        event.preventDefault();
        rotate(angle + (event.key === "ArrowRight" ? 0.15 : -0.15));
    };
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    draw();

    function operate(action) {
        if (disposed) return;
        if (action === "reset") { zoom = DEFAULT_ZOOM; angle = 0; }
        else if (action === "left" || action === "right") angle = clamp(angle + (action === "left" ? -0.16 : 0.16), -ANGLE_LIMIT, ANGLE_LIMIT);
        else if (action === "in" || action === "out") zoom = clamp(zoom + (action === "in" ? 0.14 : -0.14), 0.85, 1.5);
        draw();
    }
    function dispose() {
        if (disposed) return;
        disposed = true;
        resize.disconnect();
        canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = canvas.onpointercancel = canvas.onkeydown = null;
        disposeTree(scene);
        sun.shadow.map?.dispose();
        renderer.dispose();
    }
    return { operate, dispose };
}

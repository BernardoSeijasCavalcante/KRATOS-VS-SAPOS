import * as THREE from 'three';

// --- ELEMENTOS DA UI ---
const container = document.getElementById('game-container');
const scoreElement = document.getElementById('score');
const hpBarElement = document.getElementById('hp-bar');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreElement = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

// --- VARIÁVEIS DE ESTADO ---
let score = 0;
let maxHealth = 100;
let currentHealth = maxHealth;
let isGameOver = false;

// Variáveis de Tempo e Escalamento
let gameTime = 0;
let enemySpawnTimer = 0;
const timerElement = document.getElementById('game-timer');

// Ciclo de Dia e Noite (5 minutos = 300 segundos, 150s Dia / 150s Noite)
const CYCLE_DURATION = 300;
let isDayTime = true;
const cycleStateElement = document.getElementById('cycle-state');
const cycleTimeLeftElement = document.getElementById('cycle-time-left');

const skills = {
    q: { cd: 8, timer: 0, active: false, progress: 0 },
    w: { cd: 1, timer: 0 },
    e: { cd: 12, timer: 0, active: false, mesh: null, life: 0 },
    r: { cd: 20, timer: 0, active: false, mesh: null, charge: 0, direction: null }
};

const cdQ = document.querySelector('#skill-q .cd-overlay');
const cdW = document.querySelector('#skill-w .cd-overlay');
const cdE = document.querySelector('#skill-e .cd-overlay');
const cdR = document.querySelector('#skill-r .cd-overlay');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);
scene.fog = new THREE.Fog(0x222222, 10, 60);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// --- ILUMINAÇÃO ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffa07a, 1.2);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.top = 30;
dirLight.shadow.camera.bottom = -30;
dirLight.shadow.camera.left = -30;
dirLight.shadow.camera.right = 30;
scene.add(dirLight);

// --- CENÁRIO: MACABRE MAP GENERATOR ---
const mapElements = [];

// Chão Base (Terra Negra/Pedra)
const groundGeometry = new THREE.PlaneGeometry(250, 250);
const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.9,
    metalness: 0.1
});
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

function createMacabreCastle() {
    const castleGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 1.0 });

    // Torre Principal Central
    const mainTower = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 15, 8), stoneMat);
    mainTower.position.y = 7.5;
    mainTower.castShadow = true;
    mainTower.receiveShadow = true;
    castleGroup.add(mainTower);

    // Teto Principal
    const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(5, 6, 8), new THREE.MeshStandardMaterial({ color: 0x110000 }));
    mainRoof.position.y = 18;
    castleGroup.add(mainRoof);

    // 4 Torres laterais
    const offsets = [
        { x: 6, z: 6 }, { x: -6, z: 6 }, { x: 6, z: -6 }, { x: -6, z: -6 }
    ];

    offsets.forEach(pos => {
        const sideTower = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 10, 8), stoneMat);
        sideTower.position.set(pos.x, 5, pos.z);
        sideTower.castShadow = true;
        castleGroup.add(sideTower);

        const sideRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4, 8), new THREE.MeshStandardMaterial({ color: 0x110000 }));
        sideRoof.position.set(pos.x, 12, pos.z);
        castleGroup.add(sideRoof);
    });

    castleGroup.position.set(0, 0, -30); // Castelo fica ao fundo
    return castleGroup;
}

function createLavaMoat() {
    // Poço de lava ao redor do castelo
    const lavaGeo = new THREE.RingGeometry(12, 22, 32);
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff3300, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(0, 0.1, -30); // Logo acima do chão
    return lava;
}

function createDeadTree() {
    const treeGroup = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2e1a10, roughness: 1.0 });

    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 4 + Math.random() * 2, 5);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunk.geometry.parameters.height / 2;
    trunk.castShadow = true;
    treeGroup.add(trunk);

    // Galhos Secos
    for (let i = 0; i < 2 + Math.random() * 2; i++) {
        const branchGeometry = new THREE.CylinderGeometry(0.05, 0.2, 2 + Math.random() * 2, 5);
        const branch = new THREE.Mesh(branchGeometry, trunkMat);
        branch.position.y = 2 + Math.random() * 2;
        branch.rotation.z = (Math.random() - 0.5) * Math.PI;
        branch.rotation.x = (Math.random() - 0.5) * Math.PI;
        branch.castShadow = true;
        treeGroup.add(branch);
    }

    return treeGroup;
}

function createRock() {
    const radius = 0.5 + Math.random() * 1.5;
    const geo = new THREE.DodecahedronGeometry(radius, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
    const rock = new THREE.Mesh(geo, mat);
    rock.position.y = radius * 0.5;
    rock.castShadow = true;
    rock.receiveShadow = true;
    // Rotação aleatória para parecer natural
    rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    return rock;
}

function generateProceduralMap() {
    // Limpar mapa antigo
    mapElements.forEach(el => scene.remove(el));
    mapElements.length = 0;

    // Adicionar Castelo
    const castle = createMacabreCastle();
    scene.add(castle);
    mapElements.push(castle);

    // Adicionar Lava
    const lavaMoat = createLavaMoat();
    scene.add(lavaMoat);
    mapElements.push(lavaMoat);

    // Espalhar Árvores e Pedras pelo mapa evitando o centro/castelo e a lava
    for (let i = 0; i < 40; i++) {
        const isTree = Math.random() > 0.5;
        const element = isTree ? createDeadTree() : createRock();

        let posX, posZ, distanceToCastle, distanceToPlayerSpawn;

        // Tentativas para não nascer em cima do castelo ou no spawn do jogador
        let validPosition = false;
        let attempts = 0;
        while (!validPosition && attempts < 10) {
            posX = (Math.random() - 0.5) * 180;
            posZ = (Math.random() - 0.5) * 180;

            const tempPos = new THREE.Vector3(posX, 0, posZ);

            // Distancia até o castelo central em Z=-30
            const castleCenter = new THREE.Vector3(0, 0, -30);
            distanceToCastle = tempPos.distanceTo(castleCenter);

            // Distancia até o meio (spawn do kratos 0,0,0)
            const origin = new THREE.Vector3(0, 0, 0);
            distanceToPlayerSpawn = tempPos.distanceTo(origin);

            // Se for longe do castelo(lava termina no raio 22) e da area segura de spawn inicial
            if (distanceToCastle > 26 && distanceToPlayerSpawn > 10) {
                validPosition = true;
            }
            attempts++;
        }

        element.position.x = posX;
        element.position.z = posZ;

        scene.add(element);
        mapElements.push(element);
    }
}

// Inicializar o primeiro mapa
generateProceduralMap();

// --- CRIADOR DE MODELOS DE PERSONAGENS E INIMIGOS ---


function createKratos() {
    const kratosGroup = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0d6cc });

    const torsoGeo = new THREE.BoxGeometry(1.4, 1.6, 0.8);
    const torso = new THREE.Mesh(torsoGeo, skinMat);
    torso.position.y = 1.8;
    torso.castShadow = true;
    kratosGroup.add(torso);

    const headGeo = new THREE.SphereGeometry(0.5, 32, 32);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 3.0;
    head.castShadow = true;
    kratosGroup.add(head);

    const tattooGeo = new THREE.PlaneGeometry(0.2, 0.7);
    const tattooMat = new THREE.MeshBasicMaterial({ color: 0xbb0000, side: THREE.DoubleSide });
    const tattoo = new THREE.Mesh(tattooGeo, tattooMat);
    tattoo.position.set(-0.25, 3.1, 0.46);
    tattoo.rotation.y = -Math.PI / 8;
    tattoo.rotation.z = Math.PI / 6;
    kratosGroup.add(tattoo);

    const beardGeo = new THREE.BoxGeometry(0.6, 0.5, 0.5);
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const beard = new THREE.Mesh(beardGeo, beardMat);
    beard.position.set(0, 2.7, 0.4);
    beard.castShadow = true;
    kratosGroup.add(beard);

    const pantsGeo = new THREE.CylinderGeometry(0.8, 0.9, 1.0);
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x4a2a1a });
    const pants = new THREE.Mesh(pantsGeo, pantsMat);
    pants.position.y = 0.5;
    pants.castShadow = true;
    kratosGroup.add(pants);

    return kratosGroup;
}

function createBlade() {
    const bladeGroup = new THREE.Group();

    const handleGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.8);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.y = 0.4;
    handle.castShadow = true;
    bladeGroup.add(handle);

    const bladeGeo = new THREE.BoxGeometry(0.4, 1.4, 0.05);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xcc3311, metalness: 0.6, roughness: 0.3 });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.y = 1.3;
    blade.castShadow = true;

    const tipGeo = new THREE.ConeGeometry(0.2, 0.5, 4);
    const tip = new THREE.Mesh(tipGeo, bladeMat);
    tip.position.y = 2.2;
    tip.rotation.y = Math.PI / 4;
    tip.castShadow = true;

    bladeGroup.add(blade);
    bladeGroup.add(tip);

    return bladeGroup;
}

function createKnife() {
    const knifeGroup = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8, roughness: 0.2 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4), handleMat);
    handle.position.y = -0.2;
    knifeGroup.add(handle);

    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.8, 4), bladeMat);
    blade.position.y = 0.4;
    knifeGroup.add(blade);

    // Ajusta a rotação para ficar apontando para frente no eixo Z local (na direção que voar)
    knifeGroup.rotation.x = Math.PI / 2;

    return knifeGroup;
}

function createMemeFrog() {
    const frogGroup = new THREE.Group();
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.8 });

    const bodyGeo = new THREE.SphereGeometry(0.8, 16, 16);
    const body = new THREE.Mesh(bodyGeo, greenMat);
    body.scale.set(1, 0.8, 1);
    body.position.y = 0.6;
    body.castShadow = true;
    frogGroup.add(body);

    const eyeGeo = new THREE.SphereGeometry(0.35, 16, 16);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const pupilGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x000000 });

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.4, 1.2, 0.5);
    const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
    leftPupil.position.set(0, 0, 0.25);
    leftEye.add(leftPupil);
    frogGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.4, 1.2, 0.5);
    const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);
    rightPupil.position.set(0, 0, 0.25);
    rightEye.add(rightPupil);
    frogGroup.add(rightEye);

    const lipGeo = new THREE.BoxGeometry(1.0, 0.1, 0.2);
    const lipMat = new THREE.MeshStandardMaterial({ color: 0xcc5555 });
    const lip = new THREE.Mesh(lipGeo, lipMat);
    lip.position.set(0, 0.7, 0.8);
    frogGroup.add(lip);

    return frogGroup;
}

function createFreddy() {
    const freddyGroup = new THREE.Group();
    const brownMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const lightBrownMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 });
    const blackMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

    // Corpo
    const bodyGeo = new THREE.CylinderGeometry(0.8, 0.8, 1.8);
    const body = new THREE.Mesh(bodyGeo, brownMat);
    body.position.y = 1.0;
    body.castShadow = true;
    freddyGroup.add(body);

    // Barriga (tom mais claro)
    const bellyGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.5, 16, 1, false, 0, Math.PI);
    const belly = new THREE.Mesh(bellyGeo, lightBrownMat);
    belly.position.set(0, 1.0, 0.25);
    belly.rotation.z = Math.PI / 2;
    belly.rotation.x = Math.PI / 2;
    freddyGroup.add(belly);

    // Cabeça
    const headGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const head = new THREE.Mesh(headGeo, brownMat);
    head.position.y = 2.6;
    head.castShadow = true;
    freddyGroup.add(head);

    // Focinho
    const snoutGeo = new THREE.BoxGeometry(0.8, 0.5, 0.4);
    const snout = new THREE.Mesh(snoutGeo, lightBrownMat);
    snout.position.set(0, 2.4, 0.7);
    freddyGroup.add(snout);

    // Nariz
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.1), blackMat);
    nose.position.set(0, 2.55, 0.9);
    freddyGroup.add(nose);

    // Olhos brilhantes assustadores
    const eyeGeo = new THREE.SphereGeometry(0.15, 16, 16);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // Glow branco/azul
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05), blackMat);

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.3, 2.8, 0.65);
    const lp = pupil.clone(); lp.position.z = 0.12; leftEye.add(lp);
    freddyGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.3, 2.8, 0.65);
    const rp = pupil.clone(); rp.position.z = 0.12; rightEye.add(rp);
    freddyGroup.add(rightEye);

    // Orelhas
    const earGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.2);
    const ear1 = new THREE.Mesh(earGeo, brownMat);
    ear1.position.set(-0.5, 3.3, 0);
    ear1.rotation.x = Math.PI / 2;
    freddyGroup.add(ear1);

    const ear2 = new THREE.Mesh(earGeo, brownMat);
    ear2.position.set(0.5, 3.3, 0);
    ear2.rotation.x = Math.PI / 2;
    freddyGroup.add(ear2);

    // Chapéu (Cartola Braba)
    const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1), blackMat);
    hatBase.position.y = 3.25;
    freddyGroup.add(hatBase);

    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6), blackMat);
    hatTop.position.y = 3.6;
    freddyGroup.add(hatTop);

    return freddyGroup;
}

function createBird() {
    const birdGroup = new THREE.Group();
    const featherMat = new THREE.MeshStandardMaterial({ color: 0x8b0000 }); // Red/Brown
    const blackMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

    // Corpo
    const bodyGeo = new THREE.BoxGeometry(0.8, 0.4, 1.2);
    const body = new THREE.Mesh(bodyGeo, featherMat);
    body.castShadow = true;
    birdGroup.add(body);

    // Asas
    const wingGeo = new THREE.BoxGeometry(2.0, 0.1, 0.6);
    const leftWing = new THREE.Mesh(wingGeo, featherMat);
    leftWing.position.set(-1.4, 0, 0);
    birdGroup.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, featherMat);
    rightWing.position.set(1.4, 0, 0);
    birdGroup.add(rightWing);

    // Cabeça
    const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    const head = new THREE.Mesh(headGeo, featherMat);
    head.position.set(0, 0.2, 0.8);
    birdGroup.add(head);

    // Bico
    const beakGeo = new THREE.ConeGeometry(0.15, 0.5, 4);
    const beakMat = new THREE.MeshBasicMaterial({ color: 0xffcc00 });
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.2, 1.1);
    birdGroup.add(beak);

    return birdGroup;
}

function createSkeleton() {
    const skelGroup = new THREE.Group();
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.9 });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x222222 }); // Para olhos/nariz

    // Corpo (Costelas)
    const bodyGeo = new THREE.BoxGeometry(0.6, 1.2, 0.4);
    const body = new THREE.Mesh(bodyGeo, boneMat);
    body.position.y = 1.4;
    body.castShadow = true;
    skelGroup.add(body);

    // Cabeça (Quadrada Minecraft)
    const headGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
    const head = new THREE.Mesh(headGeo, boneMat);
    head.position.y = 2.4;
    head.castShadow = true;
    skelGroup.add(head);

    // Olhos
    const eyeGeo = new THREE.BoxGeometry(0.2, 0.1, 0.05);
    const leftEye = new THREE.Mesh(eyeGeo, darkMat);
    leftEye.position.set(-0.2, 2.5, 0.41);
    const rightEye = new THREE.Mesh(eyeGeo, darkMat);
    rightEye.position.set(0.2, 2.5, 0.41);
    skelGroup.add(leftEye);
    skelGroup.add(rightEye);

    // Nariz/Boca
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.05), darkMat);
    mouth.position.set(0, 2.2, 0.41);
    skelGroup.add(mouth);

    // Braços (Segurando Arco imaginário)
    const armGeo = new THREE.BoxGeometry(0.3, 1.2, 0.3);
    const leftArm = new THREE.Mesh(armGeo, boneMat);
    leftArm.position.set(-0.5, 1.4, 0.2);
    leftArm.rotation.x = -Math.PI / 3; // Erguido
    skelGroup.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, boneMat);
    rightArm.position.set(0.5, 1.4, 0.2);
    rightArm.rotation.x = -Math.PI / 3;
    skelGroup.add(rightArm);

    // Arco Simples
    const bowGeo = new THREE.BoxGeometry(0.05, 1.5, 0.1);
    const bowMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21 });
    const bow = new THREE.Mesh(bowGeo, bowMat);
    bow.position.set(0, 1.6, 0.6);
    skelGroup.add(bow);

    // Pernas
    const legGeo = new THREE.BoxGeometry(0.3, 1.2, 0.3);
    const leftLeg = new THREE.Mesh(legGeo, boneMat);
    leftLeg.position.set(-0.2, 0.6, 0);
    skelGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, boneMat);
    rightLeg.position.set(0.2, 0.6, 0);
    skelGroup.add(rightLeg);

    return skelGroup;
}

// --- INSTANCIANDO JOGADOR ---
const playerContainer = new THREE.Group();
scene.add(playerContainer);

const playerVisual = createKratos();
playerContainer.add(playerVisual);

const weapon = createBlade();
weapon.position.set(1.2, 1.5, 0);
weapon.rotation.x = Math.PI / 2;
playerContainer.add(weapon);

// Listas para entidades
const enemies = [];
const projectiles = [];
const bloodPools = [];
const explosions = [];
const enemySpeed = 4;
const spawnRadius = 30;

function killEnemy(index) {
    const enemy = enemies[index];
    scene.remove(enemy);
    enemies.splice(index, 1);

    if (enemy.userData.type === 'freddy') score += 5;
    else if (enemy.userData.type === 'bird') score += 3;
    else score += 1;

    scoreElement.innerText = score;
}

function damageEnemy(index, amount) {
    const enemy = enemies[index];
    if (!enemy) return;

    enemy.userData.hp -= amount;

    // Efeito de piscar hit no inimigo
    enemy.children.forEach(c => {
        if (c.material && c.material.color) {
            const oldHex = c.material.color.getHex();
            c.material.color.setHex(0xffffff);
            setTimeout(() => {
                if (c && c.material && enemies.includes(enemy)) c.material.color.setHex(oldHex);
            }, 100);
        }
    });

    if (enemy.userData.hp <= 0) {
        killEnemy(index);
    } else {
        // Atualiza a barra de vida visual
        const percent = Math.max(0, enemy.userData.hp / enemy.userData.maxHp);
        if (enemy.userData.healthBarFg) {
            enemy.userData.healthBarFg.scale.x = percent;
            enemy.userData.healthBarFg.position.x = -0.75 * (1 - percent);
        }
    }
}

function addHealthBarToEnemy(enemyGroup, maxHp, heightOffset) {
    const barGroup = new THREE.Group();
    barGroup.position.y = heightOffset;

    // Background (Vermelho escuro)
    const bgGeo = new THREE.PlaneGeometry(1.5, 0.2);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x550000, side: THREE.DoubleSide });
    const bg = new THREE.Mesh(bgGeo, bgMat);
    barGroup.add(bg);

    // Foreground (Verde Vida)
    const fgGeo = new THREE.PlaneGeometry(1.5, 0.2);
    const fgMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, side: THREE.DoubleSide });
    const fg = new THREE.Mesh(fgGeo, fgMat);
    fg.position.z = 0.01; // Levemente a frente
    barGroup.add(fg);

    enemyGroup.add(barGroup);

    // Salvar meta-dados cruciais de HP direto no userData dele
    enemyGroup.userData.healthBarFg = fg;
    enemyGroup.userData.hp = maxHp;
    enemyGroup.userData.maxHp = maxHp;
    enemyGroup.userData.barGroup = barGroup;
}

function createExplosion(pos, radius, colorHex) {
    const geo = new THREE.SphereGeometry(radius, 32, 32);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, wireframe: true, transparent: true, opacity: 0.8 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.position.y = 0.5;
    scene.add(mesh);
    explosions.push({ mesh: mesh, life: 1.0 });
}

function spawnEnemy() {
    if (isGameOver) return;

    // 10% de chance Freddy, 15% Ave, 20% Esqueleto, 55% Sapo
    const rand = Math.random();
    let type = 'frog';
    if (rand < 0.10) type = 'freddy';
    else if (rand < 0.25) type = 'bird';
    else if (rand < 0.45) type = 'skeleton';

    let enemy;
    if (type === 'freddy') enemy = createFreddy();
    else if (type === 'bird') enemy = createBird();
    else if (type === 'skeleton') enemy = createSkeleton();
    else enemy = createMemeFrog();

    const angle = Math.random() * Math.PI * 2;
    const distance = spawnRadius + Math.random() * 10;

    enemy.position.x = playerContainer.position.x + Math.cos(angle) * distance;
    enemy.position.z = playerContainer.position.z + Math.sin(angle) * distance;

    // Estado do inimigo
    enemy.userData = {
        type: type,
        lastHitTime: 0
    };

    if (type === 'freddy') {
        enemy.userData.state = 'walking';
        enemy.userData.stateTimer = 0;
        enemy.userData.chargeDirection = new THREE.Vector3();
        enemy.userData.speedBase = 2.5;
        enemy.userData.chargeSpeed = 30;
        addHealthBarToEnemy(enemy, 100, 4.0);
    } else if (type === 'bird') {
        enemy.userData.state = 'flying';
        enemy.position.y = 15;
        enemy.userData.stateTimer = 0;
        enemy.userData.swoopCount = 0;
        enemy.userData.swoopTarget = new THREE.Vector3();
        enemy.userData.chargeDirection = new THREE.Vector3();
        enemy.userData.baseSpeed = 8;
        enemy.userData.swoopSpeed = 40;
        addHealthBarToEnemy(enemy, 50, 2.5);
    } else if (type === 'skeleton') {
        enemy.userData.state = 'shooting'; // Mantém distância e atira
        enemy.userData.stateTimer = 0;
        enemy.userData.speedBase = 3;
        addHealthBarToEnemy(enemy, 30, 3.2);
    } else {
        addHealthBarToEnemy(enemy, 20, 2.0);
    }

    scene.add(enemy);
    enemies.push(enemy);
}

// Spawner dinâmico substituindo setInterval fixo
for (let i = 0; i < 5; i++) spawnEnemy();


// --- SISTEMA DE COMBATE (Lançamento de Faca) ---
function throwKnife() {
    if (isGameOver) return;

    const knife = createKnife();

    // Posiciona no Kratos, altura do peito
    knife.position.copy(playerContainer.position);
    knife.position.y = 1.8;

    // Pega a rotação atual do jogador (para onde ele tá virado)
    const angleY = playerContainer.rotation.y;

    // Prepara a direção (eixo Z interno para frente é Vector3(0,0,1))
    const direction = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), angleY);

    // Roda a faca apra apontar para frente no ar
    knife.rotation.y = angleY;
    knife.rotation.x = -Math.PI / 2; // Apontando a ponta

    // Adiciona userData para animação/lógica (velocidade e direção)
    knife.userData = {
        direction: direction,
        speed: 25, // Rápido
        age: 0
    };

    scene.add(knife);
    projectiles.push(knife);
}


// --- ESTADO E CONTROLES ---
const keys = { w: false, a: false, s: false, d: false, ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false };
let isAttacking = false;
let attackProgress = 0;

// Variáveis para MOBA Movement
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let targetMovePosition = null;

// Indicador visual de clique no chão (círculo verde)
const clickIndicatorGeo = new THREE.RingGeometry(0.5, 0.7, 16);
const clickIndicatorMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, side: THREE.DoubleSide });
const clickIndicator = new THREE.Mesh(clickIndicatorGeo, clickIndicatorMat);
clickIndicator.rotation.x = -Math.PI / 2;
clickIndicator.position.y = 0.1;
clickIndicator.visible = false;
scene.add(clickIndicator);

window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (keys.hasOwnProperty(e.key)) keys[e.key] = true;

    if (isGameOver) return;

    // SKILLS
    if (key === 'q' && skills.q.timer <= 0 && !skills.q.active) {
        skills.q.timer = skills.q.cd;
        skills.q.active = true;
        skills.q.progress = 0;
    }
    if (key === 'w' && skills.w.timer <= 0) {
        skills.w.timer = skills.w.cd;
        weapon.visible = !weapon.visible;
    }
    if (key === 'e' && skills.e.timer <= 0 && !skills.e.active) {
        skills.e.timer = skills.e.cd;
        skills.e.active = true;
        skills.e.life = 0;

        const barGeo = new THREE.SphereGeometry(3.5, 32, 16);
        const barMat = new THREE.MeshBasicMaterial({ color: 0x55aaff, wireframe: true, transparent: true, opacity: 0.3 });
        skills.e.mesh = new THREE.Mesh(barGeo, barMat);
        scene.add(skills.e.mesh);
    }
    if (key === 'r' && skills.r.timer <= 0 && !skills.r.active) {
        skills.r.timer = skills.r.cd;
        skills.r.active = true;
        skills.r.charge = 0;

        const gdGeo = new THREE.SphereGeometry(1, 32, 32);
        const gdMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.8 });
        skills.r.mesh = new THREE.Mesh(gdGeo, gdMat);
        skills.r.mesh.position.y = 8;
        playerContainer.add(skills.r.mesh);
    }

    // Atirar Faca (Spacebar)
    if (key === ' ' || e.code === 'Space') {
        throwKnife();
    }
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = false;
});

let isRightMouseDown = false;

// Clique do mouse interceptado
window.addEventListener('mousedown', (e) => {
    if (isGameOver) return;

    if (e.button === 0) { // Esquerdo (Ataque corpo-a-corpo)
        if (!isAttacking) {
            isAttacking = true;
            attackProgress = 0;
            // Agora ataca e anda ao mesmo tempo (movimento fluido)
        }
    } else if (e.button === 2) { // Direito (Mover - MOBA Style)
        isRightMouseDown = true;
        updateMoveTarget(e);
    }
});

window.addEventListener('mouseup', (e) => {
    if (e.button === 2) {
        isRightMouseDown = false;
    }
});

window.addEventListener('mousemove', (e) => {
    if (isGameOver) return;
    if (isRightMouseDown) {
        updateMoveTarget(e);
    }
});

function updateMoveTarget(e) {
    // Raycasting para achar o ponto clicado/arrastado no chão
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    // Checar interseções apenas com o plane/chão
    const intersects = raycaster.intersectObject(ground);

    if (intersects.length > 0) {
        targetMovePosition = intersects[0].point;

        // Atualizar e mostrar indicador
        clickIndicator.position.copy(targetMovePosition);
        clickIndicator.position.y = 0.1; // Ficar logo acima do chão
        clickIndicator.visible = true;
    }
}

// Impede o menu de contexto padrão no botão direito
window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});


window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Funções de Game Over e Dano
function createBloodPool(amount) {
    // Cap in size so hitkills (9999 dmg) don't cover the entire screen
    const radius = 0.5 + Math.min(amount / 20, 4);
    const geo = new THREE.CircleGeometry(radius, 32);
    const mat = new THREE.MeshBasicMaterial({
        color: 0x880000,
        transparent: true,
        opacity: 0.8,
        depthWrite: false
    });

    const pool = new THREE.Mesh(geo, mat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.copy(playerContainer.position);
    pool.position.y = 0.05;

    pool.userData = {
        amount: amount * 1.5, // Sangue pode curar um pouco mais do que o dano ou igual, pra dar sobrevivência
        maxAmount: amount * 1.5,
        radius: radius
    };

    scene.add(pool);
    bloodPools.push(pool);
}

function takeDamage(amount) {
    if (isGameOver) return;

    createBloodPool(amount);

    currentHealth -= amount;
    if (currentHealth <= 0) {
        currentHealth = 0;
        triggerGameOver();
    }

    // Atualiza barra
    const hpPercent = (currentHealth / maxHealth) * 100;
    hpBarElement.style.width = hpPercent + '%';

    // Efeito visual de dano (piscar vermelho)
    playerVisual.children.forEach(mesh => {
        if (mesh.material) {
            const originalColor = mesh.material.color.getHex();
            mesh.material.color.setHex(0xff0000);
            setTimeout(() => {
                if (!isGameOver) mesh.material.color.setHex(originalColor);
            }, 100);
        }
    });
}

function triggerGameOver() {
    isGameOver = true;
    gameOverScreen.style.display = 'flex';

    // Animação de morte do Kratos
    const fallInterval = setInterval(() => {
        playerContainer.rotation.x -= 0.1;
        playerContainer.position.y -= 0.05;
        if (playerContainer.rotation.x <= -Math.PI / 2) {
            clearInterval(fallInterval);
        }
    }, 50);
}

restartBtn.addEventListener('click', () => {
    // Resetar estado
    isGameOver = false;
    currentHealth = maxHealth;
    score = 0;
    hpBarElement.style.width = '100%';
    scoreElement.innerText = score;
    gameOverScreen.style.display = 'none';

    playerContainer.rotation.x = 0;
    playerContainer.position.set(0, 0, 0);

    // Limpar Inimigos e Objetos
    enemies.forEach(e => scene.remove(e));
    enemies.length = 0;
    projectiles.forEach(p => scene.remove(p));
    projectiles.length = 0;
    bloodPools.forEach(p => scene.remove(p));
    bloodPools.length = 0;
    explosions.length = 0;

    // Gerar Mapa Novo!
    generateProceduralMap();

    // Repor Tempo
    gameTime = 0;
    enemySpawnTimer = 0;
    timerElement.innerText = "00:00";

    // Limpar Skills
    if (skills.e.mesh) { scene.remove(skills.e.mesh); skills.e.mesh = null; }
    if (skills.r.mesh) { scene.remove(skills.r.mesh); playerContainer.remove(skills.r.mesh); skills.r.mesh = null; }
    skills.q.active = false; skills.e.active = false; skills.r.active = false;
    skills.q.timer = 0; skills.w.timer = 0; skills.e.timer = 0; skills.r.timer = 0;
});


// --- LOOP PRINCIPAL DO JOGO ---
const clock = new THREE.Clock();
const moveSpeed = 10;
const rotationSpeed = 10;

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const elapsedTime = clock.getElapsedTime();

    if (!isGameOver) {
        // --- TEMPO DE SOBREVIVÊNCIA ---
        gameTime += delta;
        const mins = Math.floor(gameTime / 60).toString().padStart(2, '0');
        const secs = Math.floor(gameTime % 60).toString().padStart(2, '0');
        timerElement.innerText = `${mins}:${secs}`;

        // --- CICLO DE DIA E NOITE (5 Minutos) ---
        const cycleProgress = gameTime % CYCLE_DURATION; // 0 a 300
        const isCurrentlyDay = cycleProgress < (CYCLE_DURATION / 2); // 0 a 150 = Dia
        const timeInCurrentState = isCurrentlyDay ? cycleProgress : cycleProgress - (CYCLE_DURATION / 2);
        const timeLeftInState = (CYCLE_DURATION / 2) - timeInCurrentState;

        // Atualiza UI
        cycleStateElement.innerText = isCurrentlyDay ? 'DIA' : 'NOITE';
        cycleStateElement.style.color = isCurrentlyDay ? '#ffd700' : '#4444ff';
        const cMins = Math.floor(timeLeftInState / 60).toString().padStart(2, '0');
        const cSecs = Math.floor(timeLeftInState % 60).toString().padStart(2, '0');
        cycleTimeLeftElement.innerText = `${cMins}:${cSecs}`;

        // Transição de Cores e Luz
        // Dia: Fundo Azul Claro 0x87CEEB, Luz Forte
        // Noite: Fundo Escuro 0x111111, Luz Fraca
        const dayColor = new THREE.Color(0x87CEEB);
        const nightColor = new THREE.Color(0x111111);

        let blendFactor = 0;
        const transitionDuration = 10; // 10 segundos de transição suave

        if (isCurrentlyDay) {
            if (timeInCurrentState < transitionDuration) {
                // Amanhecendo (Noite -> Dia)
                blendFactor = timeInCurrentState / transitionDuration;
                scene.background.copy(nightColor).lerp(dayColor, blendFactor);
                scene.fog.color.copy(nightColor).lerp(dayColor, blendFactor);
                dirLight.intensity = 0.2 + (1.0 * blendFactor);
                ambientLight.intensity = 0.1 + (0.3 * blendFactor);
            } else {
                // Dia Pleno
                scene.background.copy(dayColor);
                scene.fog.color.copy(dayColor);
                dirLight.intensity = 1.2;
                ambientLight.intensity = 0.4;
            }
        } else {
            if (timeInCurrentState < transitionDuration) {
                // Anoitecendo (Dia -> Noite)
                blendFactor = timeInCurrentState / transitionDuration;
                scene.background.copy(dayColor).lerp(nightColor, blendFactor);
                scene.fog.color.copy(dayColor).lerp(nightColor, blendFactor);
                dirLight.intensity = 1.2 - (1.0 * blendFactor);
                ambientLight.intensity = 0.4 - (0.3 * blendFactor);
            } else {
                // Noite Plena
                scene.background.copy(nightColor);
                scene.fog.color.copy(nightColor);
                dirLight.intensity = 0.2;
                ambientLight.intensity = 0.1;
            }
        }

        // --- SPAWN DINÂMICO ESCALÁVEL (SÓ DE NOITE) ---
        if (!isCurrentlyDay) {
            // A taxa de spawn base é 2 segundos. Ela diminui com o tempo até um cap de 0.5s.
            const adjustedSpawnRate = Math.max(0.4, 2.0 - (gameTime / 90)); // Em 1:30 min de jogo chega a ~1.0s
            enemySpawnTimer += delta;
            if (enemySpawnTimer > adjustedSpawnRate) {
                spawnEnemy();
                enemySpawnTimer = 0;
            }
        }

        // --- COOLDOWNS DE SKILLS ---
        if (skills.q.timer > 0) { skills.q.timer -= delta; cdQ.style.height = (skills.q.timer / skills.q.cd) * 100 + '%'; } else { cdQ.style.height = '0%'; }
        if (skills.w.timer > 0) { skills.w.timer -= delta; cdW.style.height = (skills.w.timer / skills.w.cd) * 100 + '%'; } else { cdW.style.height = '0%'; }
        if (skills.e.timer > 0) { skills.e.timer -= delta; cdE.style.height = (skills.e.timer / skills.e.cd) * 100 + '%'; } else { cdE.style.height = '0%'; }
        if (skills.r.timer > 0) { skills.r.timer -= delta; cdR.style.height = (skills.r.timer / skills.r.cd) * 100 + '%'; } else { cdR.style.height = '0%'; }

        // 1. MOVIMENTO DO JOGADOR (MOBA CLICK TO MOVE)
        if (targetMovePosition) { // Removida trava de ataque (Pode andar enqnt ataca)
            const dist = playerContainer.position.distanceTo(targetMovePosition);

            // Fica rodando animação no indicador
            if (clickIndicator.visible) {
                clickIndicator.scale.set(1 + Math.sin(elapsedTime * 10) * 0.1, 1 + Math.sin(elapsedTime * 10) * 0.1, 1);
            }

            if (dist > 0.5) { // Threshold de chegada p/ não ficar tremendo
                // Direção para o alvo
                const direction = new THREE.Vector3().subVectors(targetMovePosition, playerContainer.position);
                direction.y = 0; // Trava o eixo Y
                direction.normalize();

                const actualMoveSpeed = skills.q.active ? moveSpeed * 0.5 : (skills.e.active ? moveSpeed * 1.5 : moveSpeed);

                playerContainer.position.addScaledVector(direction, actualMoveSpeed * delta);

                // Rotacionar personagem para a direção do movimento suavemente
                const targetAngle = Math.atan2(direction.x, direction.z);
                let currentAngle = playerContainer.rotation.y;
                let diff = targetAngle - currentAngle;
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;

                playerContainer.rotation.y += diff * rotationSpeed * delta;

            } else {
                // Chegou
                targetMovePosition = null;
                clickIndicator.visible = false;
            }
        }

        // --- SKILL Q: CICLONE/SMASH ---
        if (skills.q.active) {
            skills.q.progress += delta * 1.5; // Rapidez do pulo
            if (skills.q.progress < 1) {
                playerContainer.position.y = Math.sin(skills.q.progress * Math.PI) * 6; // Pula 6 unidades
            } else {
                playerContainer.position.y = 0;
                skills.q.active = false;

                // Explodir no chão!
                createExplosion(playerContainer.position, 6, 0xff5555);

                // Matar tudo na área (Ou melhor, 50 Dano Fixo)
                for (let i = enemies.length - 1; i >= 0; i--) {
                    if (enemies[i].position.distanceTo(playerContainer.position) <= 6) {
                        damageEnemy(i, 50);
                    }
                }
            }
        } else {
            playerContainer.position.y = 0;
        }

        // --- SKILL E: BARREIRA DEFENSIVA ---
        if (skills.e.active && skills.e.mesh) {
            skills.e.life += delta;
            skills.e.mesh.position.copy(playerContainer.position);
            skills.e.mesh.position.y = 1;

            // Empurrar e causar dano leve a sapos e geral
            for (let i = enemies.length - 1; i >= 0; i--) {
                const enemy = enemies[i];
                if (enemy.position.distanceTo(playerContainer.position) < 3.5) {
                    const pushDir = new THREE.Vector3().subVectors(enemy.position, playerContainer.position).normalize();
                    enemy.position.addScaledVector(pushDir, 15 * delta);

                    damageEnemy(i, 10 * delta); // Dá dano contínuo bem baixo
                }
            }

            if (skills.e.life > 3) { // 3 Segundos de duração
                scene.remove(skills.e.mesh);
                skills.e.mesh = null;
                skills.e.active = false;
            }
        }

        // --- SKILL R: GENKI DAMA ---
        if (skills.r.active) {
            if (skills.r.charge < 3) {
                // Carregando...
                skills.r.charge += delta;
                const scale = 1 + (skills.r.charge * 3); // Escala subindo até ~10
                if (skills.r.mesh) {
                    skills.r.mesh.scale.set(scale, scale, scale);
                    skills.r.mesh.rotation.y += 5 * delta;
                }
            } else if (skills.r.charge >= 3 && skills.r.charge < 3.1) {
                // Prepara lançamento
                skills.r.charge = 4;

                // Pega pos global
                const worldPos = new THREE.Vector3();
                skills.r.mesh.getWorldPosition(worldPos);

                // Forma segura de tirar do player e botar na cena mantendo escala e pos real
                playerContainer.remove(skills.r.mesh);
                scene.add(skills.r.mesh);
                skills.r.mesh.position.copy(worldPos);
                skills.r.mesh.scale.set(10, 10, 10); // Travar escala máxima

                const angleY = playerContainer.rotation.y;
                skills.r.direction = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), angleY);
            } else if (skills.r.charge >= 4) {
                // Voando!
                skills.r.mesh.position.addScaledVector(skills.r.direction, 25 * delta);
                skills.r.mesh.rotation.y += 10 * delta;

                for (let i = enemies.length - 1; i >= 0; i--) {
                    // Raio da esfera é 10, usar 12 de colisão
                    if (enemies[i].position.distanceTo(skills.r.mesh.position) < 12) {
                        damageEnemy(i, 9999);
                        // Efeito visual
                        createExplosion(enemies[i] ? enemies[i].position : new THREE.Vector3(), 2, 0x00ffff);
                    }
                }

                skills.r.charge += delta;
                if (skills.r.charge > 8) { // Voa por 4s
                    scene.remove(skills.r.mesh);
                    skills.r.mesh = null;
                    skills.r.active = false;
                }
            }
        }

        // 2. LÓGICA DE ATAQUE CORPO-A-CORPO (Lâmina do Caos)
        let damageHitboxActive = false;
        if (isAttacking && weapon.visible) {
            attackProgress += delta * 15;
            if (attackProgress < Math.PI) {
                weapon.rotation.z = Math.sin(attackProgress) * -1.5;
                weapon.rotation.x = (Math.PI / 2) - Math.sin(attackProgress) * 2.0;
                damageHitboxActive = true;
            } else {
                isAttacking = false;
                attackProgress = 0;
                weapon.rotation.z = 0;
                weapon.rotation.x = Math.PI / 2;
            }
        }

        // 3. IA DOS INIMIGOS E COLISÃO COM JOGADOR/LÂMINA E HP BAR RAYCASTING
        for (let i = enemies.length - 1; i >= 0; i--) {
            const enemy = enemies[i];

            if (enemy.userData.barGroup) {
                // Fazer a barrinha de vida sempre olhar pra câmera
                enemy.userData.barGroup.lookAt(camera.position);
            }

            const distToPlayer = enemy.position.distanceTo(playerContainer.position);

            if (enemy.userData.type === 'freddy') {
                // >>> LÓGICA DO FREDDY <<<
                enemy.userData.stateTimer += delta;

                if (enemy.userData.state === 'walking') {
                    // Andando devagar e mirando no jogador
                    enemy.lookAt(playerContainer.position);
                    const direction = new THREE.Vector3().subVectors(playerContainer.position, enemy.position).normalize();
                    enemy.position.addScaledVector(direction, enemy.userData.speedBase * delta);

                    // Animação boba de passos pesados
                    enemy.position.y = Math.abs(Math.sin(elapsedTime * 4 + i)) * 0.2;

                    // A cada 5 segundos ele prepara pra dar investida
                    if (enemy.userData.stateTimer >= 5.0) {
                        enemy.userData.state = 'charging';
                        enemy.userData.stateTimer = 0;
                        // Trava a direção que ele vai correr em linha reta
                        enemy.userData.chargeDirection.copy(direction);
                    }
                } else if (enemy.userData.state === 'charging') {
                    // Jumpscare total, corre reto super rápido ignoring lookAt
                    enemy.position.addScaledVector(enemy.userData.chargeDirection, enemy.userData.chargeSpeed * delta);

                    // Investida dura só 0.5 segundos pra atravessar a tela
                    if (enemy.userData.stateTimer >= 0.5) {
                        enemy.userData.state = 'walking';
                        enemy.userData.stateTimer = 0;
                    }
                }

                // Dano do Freddy: Hitkill 
                // Aumentamos o range da hitbox dele um pouco pq ele é grande
                if (distToPlayer < 2.0 && elapsedTime - enemy.userData.lastHitTime > 1.0) {
                    takeDamage(9999); // Hitkill
                    enemy.userData.lastHitTime = elapsedTime;
                }

            } else if (enemy.userData.type === 'bird') {
                // >>> LÓGICA DA AVE DE RAPINA <<<
                enemy.userData.stateTimer += delta;

                if (enemy.userData.state === 'flying') {
                    const hoverTarget = playerContainer.position.clone();
                    hoverTarget.y = 15;

                    // Circular o jogador do céu
                    hoverTarget.x += Math.cos(elapsedTime * 2 + i) * 6;
                    hoverTarget.z += Math.sin(elapsedTime * 2 + i) * 6;

                    // Move em direção ao hover alvo devagar
                    const dir = new THREE.Vector3().subVectors(hoverTarget, enemy.position).normalize();
                    if (enemy.position.distanceTo(hoverTarget) > 1) {
                        enemy.position.addScaledVector(dir, enemy.userData.baseSpeed * delta);
                    }

                    enemy.lookAt(playerContainer.position); // Olha pro jogador la embaixo
                    enemy.position.y = 15;

                    // Bater de asas visual
                    const wings = enemy.children.filter((c, idx) => idx === 1 || idx === 2);
                    if (wings.length === 2) {
                        wings[0].rotation.z = Math.sin(elapsedTime * 15) * 0.5;
                        wings[1].rotation.z = -Math.sin(elapsedTime * 15) * 0.5;
                    }

                    // A cada 4 segundos no céu, dá o razante
                    if (enemy.userData.stateTimer >= 4.0) {
                        enemy.userData.state = 'swooping';
                        enemy.userData.stateTimer = 0;
                        enemy.userData.swoopTarget.copy(playerContainer.position);
                        enemy.userData.swoopTarget.y = 0.5; // Tenta bater no corpo
                    }

                } else if (enemy.userData.state === 'swooping') {
                    enemy.lookAt(enemy.userData.swoopTarget);
                    const dir = new THREE.Vector3().subVectors(enemy.userData.swoopTarget, enemy.position).normalize();
                    enemy.position.addScaledVector(dir, enemy.userData.swoopSpeed * delta);

                    // Congela asas
                    const wings = enemy.children.filter((c, idx) => idx === 1 || idx === 2);
                    if (wings.length === 2) {
                        wings[0].rotation.z = -0.5;
                        wings[1].rotation.z = 0.5;
                    }

                    // Dano do razante (Metade da vida máxima)
                    // Raio aumentado para 3.5 para garantir que o hit registre mesmo se passar muito rápido
                    if (distToPlayer < 3.5 && elapsedTime - enemy.userData.lastHitTime > 1.0) {
                        takeDamage(maxHealth / 2);
                        enemy.userData.lastHitTime = elapsedTime;
                        // Acertou, já sobe
                        enemy.userData.state = 'returning_up';
                        enemy.userData.swoopCount++;
                    }

                    // Checa se atingiu o chão ou pegou o alvo sem dar dano (errou)
                    if (enemy.position.y <= 1.5 || enemy.position.distanceTo(enemy.userData.swoopTarget) < 2) {
                        enemy.userData.state = 'returning_up';
                        enemy.userData.swoopCount++;
                    }

                } else if (enemy.userData.state === 'returning_up') {
                    const upTarget = enemy.position.clone();
                    upTarget.y = 15;
                    const lookTarget = upTarget.clone();
                    lookTarget.y = 20;
                    enemy.lookAt(lookTarget);
                    enemy.position.addScaledVector(new THREE.Vector3(0, 1, 0), 20 * delta);

                    if (enemy.position.y >= 14.5) {
                        if (enemy.userData.swoopCount >= 3) {
                            enemy.userData.state = 'grounded_walking';
                            enemy.userData.stateTimer = 0;
                            enemy.position.y = 1.0;
                        } else {
                            enemy.userData.state = 'flying';
                            enemy.userData.stateTimer = 0;
                        }
                    }

                } else if (enemy.userData.state === 'grounded_walking') {
                    // Cuidado! Igual ao Fredão
                    enemy.position.y = 1.0;
                    enemy.lookAt(playerContainer.position);
                    const dir = new THREE.Vector3().subVectors(playerContainer.position, enemy.position).normalize();
                    enemy.position.addScaledVector(dir, 2.5 * delta); // Mesma vel de caminhada do Freddy

                    // Para asas de bater muito
                    const wings = enemy.children.filter((c, idx) => idx === 1 || idx === 2);
                    if (wings.length === 2) { wings[0].rotation.z = 0; wings[1].rotation.z = 0; }
                    enemy.rotation.z = Math.sin(elapsedTime * 6) * 0.2; // Caminhar bobo

                    if (enemy.userData.stateTimer >= 5.0) {
                        enemy.userData.state = 'grounded_charging';
                        enemy.userData.stateTimer = 0;
                        enemy.userData.chargeDirection.copy(dir);
                        enemy.rotation.z = 0;
                    }

                } else if (enemy.userData.state === 'grounded_charging') {
                    enemy.position.addScaledVector(enemy.userData.chargeDirection, 30 * delta); // Hitkill dash speed
                    if (enemy.userData.stateTimer >= 0.5) {
                        enemy.userData.state = 'grounded_walking';
                        enemy.userData.stateTimer = 0;
                    }
                }

                // Dano do Charge Terrestre = Mesma lógica do Freddy (Hitkill)
                if ((enemy.userData.state === 'grounded_walking' || enemy.userData.state === 'grounded_charging')
                    && distToPlayer < 2.0 && elapsedTime - enemy.userData.lastHitTime > 1.0) {
                    takeDamage(9999);
                    enemy.userData.lastHitTime = elapsedTime;
                }

            } else if (enemy.userData.type === 'skeleton') {
                // >>> LÓGICA DO ESQUELETO (RANGED) <<<
                enemy.lookAt(playerContainer.position);
                const toPlayer = new THREE.Vector3().subVectors(playerContainer.position, enemy.position);
                const distanceXY = new THREE.Vector2(toPlayer.x, toPlayer.z).length();
                toPlayer.normalize();

                // Ficar a 15 de distância (Kite)
                if (distanceXY > 16) {
                    // Andar na direção do jogador
                    enemy.position.addScaledVector(toPlayer, enemy.userData.speedBase * delta);
                    enemy.position.y = Math.abs(Math.sin(elapsedTime * 6 + i)) * 0.3;
                } else if (distanceXY < 12) {
                    // Andar pra trás fugindo
                    enemy.position.addScaledVector(toPlayer, -enemy.userData.speedBase * delta);
                    enemy.position.y = Math.abs(Math.sin(elapsedTime * 6 + i)) * 0.3;
                } else {
                    enemy.position.y = 0;
                }

                enemy.userData.stateTimer += delta;
                // Atirar Flecha a cada 2.5s
                if (enemy.userData.stateTimer > 2.5) {
                    enemy.userData.stateTimer = 0;

                    const arrowGroup = new THREE.Group();
                    // Corpo da flecha
                    const shaftGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.8);
                    const shaftMat = new THREE.MeshBasicMaterial({ color: 0x885533 });
                    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
                    arrowGroup.add(shaft);

                    // Ponta da flecha
                    const tipGeo = new THREE.ConeGeometry(0.06, 0.2, 4);
                    const tipMat = new THREE.MeshBasicMaterial({ color: 0xcccccc });
                    const tip = new THREE.Mesh(tipGeo, tipMat);
                    tip.position.y = 0.4;
                    arrowGroup.add(tip);

                    // A flecha rotaciona pra apontar pra frente no eixo Z assimática com o lookAt base
                    arrowGroup.rotation.x = Math.PI / 2;

                    const arrow = new THREE.Group();
                    arrow.add(arrowGroup);

                    arrow.position.copy(enemy.position);
                    arrow.position.y = 1.6; // Começa do arco

                    // Precisão (aponta levemente na frente do Kratos)
                    const interceptV = new THREE.Vector3().copy(playerContainer.position).add(new THREE.Vector3(0, 1, 0));
                    arrow.lookAt(interceptV);

                    // Velocidade da direção = olhar pro Kratos
                    arrow.userData = {
                        isEnemyProjectile: true,
                        direction: new THREE.Vector3(0, 0, 1).applyQuaternion(arrow.quaternion),
                        speed: 20,
                        age: 0
                    };

                    scene.add(arrow);
                    projectiles.push(arrow);
                }

            } else {
                // >>> LÓGICA DO SAPO (ORIGINAL) <<<
                enemy.lookAt(playerContainer.position);
                const direction = new THREE.Vector3().subVectors(playerContainer.position, enemy.position).normalize();

                if (distToPlayer > 1.5) {
                    // Perseguindo
                    enemy.position.addScaledVector(direction, enemySpeed * delta);
                    enemy.position.y = Math.abs(Math.sin(elapsedTime * 8 + i)) * 1.5;
                } else {
                    // Muito perto = Atacar o Kratos! (A cada 1 segundo)
                    if (elapsedTime - enemy.userData.lastHitTime > 1.0) {
                        takeDamage(10); // 10 de dano por mordida do sapo
                        enemy.userData.lastHitTime = elapsedTime;
                    }
                }
            }

            // --- Checando morte pela Lâmina do Caos ---
            let attackRange = 3.8;
            if (enemy.userData.type === 'freddy') attackRange = 4.5;
            if (enemy.userData.type === 'bird') attackRange = 4.5;
            if (enemy.userData.type === 'skeleton') attackRange = 4.0;

            // Mata geral (Sapos, Freddy, Ave, Esqueleto)
            if (damageHitboxActive && distToPlayer < attackRange) {
                const playerDir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), playerContainer.rotation.y);
                const toEnemyDir = new THREE.Vector3().subVectors(enemy.position, playerContainer.position).normalize();

                if (playerDir.dot(toEnemyDir) > 0.3) {
                    if (elapsedTime - enemy.userData.lastHitTime > 0.3) { // 0.3s cooldown do hit
                        damageEnemy(i, 20); // Dano pesado da espada
                        if (enemies[i]) enemies[i].userData.lastHitTime = elapsedTime;
                    }
                    continue;
                }
            }
        }
    }

    // --- ATUALIZAR EXPLOSÕES VISUAIS ---
    for (let i = explosions.length - 1; i >= 0; i--) {
        const exp = explosions[i];
        exp.life -= delta;
        if (exp.life <= 0) {
            scene.remove(exp.mesh);
            explosions.splice(i, 1);
        } else {
            exp.mesh.material.opacity = exp.life * 0.8;
            const scale = 1 + (1 - exp.life) * 0.5;
            exp.mesh.scale.set(scale, scale, scale);
        }
    }

    // 4. ATUALIZAR PROJÉTEIS (Facas) independente de Game Over para efeito visual
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];

        // Mover faca
        p.position.addScaledVector(p.userData.direction, p.userData.speed * delta);
        // Fazer girar no próprio eixo pra ficar maneiro
        p.rotation.z += 20 * delta;

        p.userData.age += delta;
        // Se voar demais, remove (2 segundos)
        if (p.userData.age > 2) {
            scene.remove(p);
            projectiles.splice(i, 1);
            continue;
        }

        // Flecha de Inimigo batendo no Kratos
        if (p.userData.isEnemyProjectile) {
            if (p.position.distanceTo(playerContainer.position) < 1.0) {
                // Flecha tira 1/5 da vida máxima (20 de HP)
                takeDamage(maxHealth / 5);
                scene.remove(p);
                projectiles.splice(i, 1);
            }
            continue; // Flecha de Inimigo não acerta inimigo
        }

        // Checar colisão da Faca do Kratos com inimigos
        let hitEnemy = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
            const enemy = enemies[j];
            const dist = p.position.distanceTo(enemy.position);

            // Hitbox dinâmica baseada no tipo para o projétil
            let hitRadius = 1.5;
            if (enemy.userData.type === 'freddy') hitRadius = 2.5;
            if (enemy.userData.type === 'bird') hitRadius = 2.0;

            if (dist < hitRadius) {
                damageEnemy(j, 30); // Faca dá 30 de dano
                hitEnemy = true;
                break; // Mata só uma coisa por faca
            }
        }

        // Se bateu no inimigo, remove a faca também
        if (hitEnemy) {
            scene.remove(p);
            projectiles.splice(i, 1);
        }
    }

    // 4.5. POÇAS DE SANGUE (Cura)
    if (!isGameOver && currentHealth < maxHealth) {
        for (let i = bloodPools.length - 1; i >= 0; i--) {
            const pool = bloodPools[i];
            const dist = playerContainer.position.distanceTo(pool.position);

            if (dist < pool.userData.radius + 0.8) {
                const healRate = 15; // Velocidade da cura por segundo
                const healAmount = healRate * delta;

                const actualHeal = Math.min(healAmount, pool.userData.amount);

                pool.userData.amount -= actualHeal;
                currentHealth = Math.min(currentHealth + actualHeal, maxHealth);

                const hpPercent = (currentHealth / maxHealth) * 100;
                hpBarElement.style.width = hpPercent + '%';

                const scale = Math.max(0.01, pool.userData.amount / pool.userData.maxAmount);
                pool.scale.set(scale, scale, 1);

                if (pool.userData.amount <= 0.01) {
                    scene.remove(pool);
                    bloodPools.splice(i, 1);
                }

                if (currentHealth >= maxHealth) break;
            }
        }
    }

    // 5. CÂMERA
    const cameraOffset = new THREE.Vector3(0, 8, 12);
    const targetCameraPos = playerContainer.position.clone().add(cameraOffset);
    camera.position.lerp(targetCameraPos, 5 * delta);
    camera.lookAt(playerContainer.position);

    renderer.render(scene, camera);
}

animate();

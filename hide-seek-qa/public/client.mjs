import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
// Match r128 reference's legacy colour handling.
THREE.ColorManagement.enabled=false;
import {MAP as MAZE_MAP,HEROES,lockers,crates,gates,exit,jail,dist,canMove,solid,clear,nearbyLocker,lockerFront,LOCKER_WIDTH,LOCKER_DEPTH} from './world.mjs';
    const ROWS = MAZE_MAP.length;
    const COLS = MAZE_MAP[0].length;
    const CELL_SIZE = 4.0;
    const WALL_HEIGHT = 3.4;

    const PLAYER_RADIUS = 0.42;
    const PLAYER_START = { c: 1, r: 13 };
    const CHASER_START = { c: 11, r: 2 };
    const EXIT_CELL = { c: 13, r: 1 };

    // 게임 상태 변수
    let gameState = 'title'; // 'title' | 'playing' | 'win' | 'caught'
    let timeLeft = 300; // 3분
    let showMinimap = true;

    // Three.js 핵심 객체
    let scene, camera, renderer;
    let playerGroup, playerFlashlight, flashlightTarget;
    let exitGlowLight;
    let clock = new THREE.Clock();

    // 플레이어 상태
    const player = {
      x: (PLAYER_START.c + 0.5) * CELL_SIZE,
      z: (PLAYER_START.r + 0.5) * CELL_SIZE,
      yaw: 0, // 0 = -Z 방향 바라봄 (북쪽)
      baseSpeed: 5.4,
      boostActive: false,
      boostTimer: 0,
      boostCooldown: 0,
      walkCycle: 0
    };

    // 입력 상태
    const keys = {};
    let lookBackActive = false;
    let isRightDragging = false;
    let lastDragX = 0;
    let joyVector = { x: 0, y: 0 };
    let joyTouchId = null;
    let camDragTouchId = null;

    // 오디오 (Web Audio API 심장박동)
    let audioCtx = null;
    let heartbeatTimer = 0;

    // DOM 참조
    const elHudTop = document.getElementById('hud-top');
    const elTimerText = document.getElementById('timer-text');
    const elDistanceText = document.getElementById('distance-text');
    const elDangerVignette = document.getElementById('danger-vignette');
    const elTitleOverlay = document.getElementById('title-overlay');
    const elResultOverlay = document.getElementById('result-overlay');
    const elTouchControls = document.getElementById('touch-controls');
    const elPcHints = document.getElementById('pc-hints');
    const elBtnBoost = document.getElementById('btn-boost');
    const elBoostCdText = document.getElementById('boost-cd-text');
    const elBtnLookback = document.getElementById('btn-lookback');
    const elMinimapCanvas = document.getElementById('minimap-canvas');
    const minimapCtx = elMinimapCanvas.getContext('2d');

    // =========================================================================
    // 2. Canvas 기반 절차적 텍스처 생성 (외부 이미지 의존성 0)
    // 구역별 색상을 다르게 해서 백뷰에서도 방향 감각을 유지하도록 설계
    // =========================================================================
    function createWallTexture(type) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');

      // 상단 베이지 석고
      ctx.fillStyle = type === 4 ? '#c7beab' : '#bfb7a4';
      ctx.fillRect(0, 0, 256, 130);

      // 하단 학교 복도 페인트 (기본 초록, 교실 청록, 사물함 짙은 녹색)
      if (type === 3) {
        ctx.fillStyle = '#334e47';
      } else if (type === 4) {
        ctx.fillStyle = '#3f5259';
      } else {
        ctx.fillStyle = '#476152';
      }
      ctx.fillRect(0, 130, 256, 126);

      // 미세한 노이즈/얼룩
      for (let i = 0; i < 650; i++) {
        const nx = Math.random() * 256;
        const ny = Math.random() * 256;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(nx, ny, 3, 3);
      }

      // 중간 띠 몰딩
      ctx.fillStyle = '#2a332d';
      ctx.fillRect(0, 126, 256, 7);

      // 걸레받이
      ctx.fillStyle = '#1f2622';
      ctx.fillRect(0, 240, 256, 16);

      // 사물함 디테일 (type === 3)
      if (type === 3) {
        for (let i = 0; i < 3; i++) {
          const lx = 18 + i * 76;
          ctx.fillStyle = '#4a6168';
          ctx.fillRect(lx, 56, 66, 182);
          ctx.strokeStyle = '#1e2c30';
          ctx.lineWidth = 3;
          ctx.strokeRect(lx, 56, 66, 182);
          // 통풍구
          ctx.fillStyle = '#1f292e';
          for (let v = 0; v < 4; v++) {
            ctx.fillRect(lx + 14, 72 + v * 7, 38, 3);
          }
          // 손잡이
          ctx.fillStyle = '#9ca3af';
          ctx.fillRect(lx + 52, 140, 5, 16);
        }
      }

      // 교실 게시판/창문 디테일 (type === 4)
      if (type === 4) {
        ctx.fillStyle = '#2c3e35';
        ctx.fillRect(36, 46, 184, 72);
        ctx.strokeStyle = '#5e452f';
        ctx.lineWidth = 6;
        ctx.strokeRect(36, 46, 184, 72);
        // 메모지
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(58, 62, 26, 30);
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(102, 58, 32, 28);
        ctx.fillStyle = '#fce7f3';
        ctx.fillRect(156, 66, 28, 30);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    }

    function createFloorTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#383b3e';
      ctx.fillRect(0, 0, 256, 256);

      // 체커보드 학교 복도 타일
      const size = 64;
      for (let r = 0; r < 4; r++) {
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle = (r + col) % 2 === 0 ? '#404347' : '#35383c';
          ctx.fillRect(col * size, r * size, size, size);
          ctx.strokeStyle = 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 2;
          ctx.strokeRect(col * size, r * size, size, size);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(COLS * 1.5, ROWS * 1.5);
      return tex;
    }

    function createExitSignTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 96;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#059669';
      ctx.fillRect(0, 0, 256, 96);
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 88);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 46px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXIT 비상구', 128, 50);
      return new THREE.CanvasTexture(c);
    }

    // =========================================================================
    // 3. 3D 씬 초기화
    // =========================================================================
    function initScene() {
      const container = document.getElementById('game-container');
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x07090d);
      scene.fog = new THREE.FogExp2(0x07090d, 0.085);

      camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 60);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.useLegacyLights = true; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      // 은은한 환경광 (완전 암흑 방지)
      const ambientLight = new THREE.AmbientLight(0x4b5563, 0.42);
      scene.add(ambientLight);

      const hemiLight = new THREE.HemisphereLight(0x6b7280, 0x111827, 0.35);
      scene.add(hemiLight);

      // 바닥 & 천장
      const floorGeo = new THREE.PlaneGeometry(COLS * CELL_SIZE, ROWS * CELL_SIZE);
      const floorMat = new THREE.MeshStandardMaterial({
        map: createFloorTexture(),
        roughness: 0.85,
        metalness: 0.05
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set((COLS * CELL_SIZE) / 2, 0, (ROWS * CELL_SIZE) / 2);
      scene.add(floor);

      const ceilMat = new THREE.MeshStandardMaterial({ color: 0x1f2428, roughness: 0.95 });
      const ceil = new THREE.Mesh(floorGeo, ceilMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set((COLS * CELL_SIZE) / 2, WALL_HEIGHT, (ROWS * CELL_SIZE) / 2);
      scene.add(ceil);

      // 벽 메쉬 생성
      const wallMats = {
        1: new THREE.MeshStandardMaterial({ map: createWallTexture(1), roughness: 0.88 }),
        3: new THREE.MeshStandardMaterial({ map: createWallTexture(3), roughness: 0.72, metalness: 0.18 }),
        4: new THREE.MeshStandardMaterial({ map: createWallTexture(4), roughness: 0.85 })
      };
      const wallGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = MAZE_MAP[r][c];
          if (cell === 1 || cell === 3 || cell === 4) {
            const wall = new THREE.Mesh(wallGeo, wallMats[cell]);
            wall.position.set((c + 0.5) * CELL_SIZE, WALL_HEIGHT / 2, (r + 0.5) * CELL_SIZE);
            scene.add(wall);
          } else if (cell === 2) {
            buildExitGate(c, r);
          }
        }
      }

      buildPlayer();
      buildProps();

      window.addEventListener('resize', onWindowResize);
    }

    // 비상구(EXIT) 문 및 초록색 조명
    function buildExitGate(c, r) {
      const gx = (c + 0.5) * CELL_SIZE;
      const gz = (r + 0.5) * CELL_SIZE;

      const doorGeo = new THREE.BoxGeometry(CELL_SIZE * 0.7, 2.5, 0.25);
      const doorMat = new THREE.MeshStandardMaterial({
        color: 0x065f46,
        emissive: 0x10b981,
        emissiveIntensity: 0.75,
        roughness: 0.4
      });
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(gx, 1.25, gz - 0.6);
      scene.add(door);

      const signGeo = new THREE.BoxGeometry(1.6, 0.6, 0.15);
      const signMat = new THREE.MeshBasicMaterial({ map: createExitSignTexture() });
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(gx, 2.75, gz - 0.2);
      scene.add(sign);

      exitGlowLight = new THREE.PointLight(0x34d399, 2.4, 12);
      exitGlowLight.position.set(gx, 1.8, gz + 0.3);
      scene.add(exitGlowLight);
    }

    // 플레이어 (학생 뒷모습이 잘 보이도록 교복 + 백팩 + 머리 구성)
    function buildPlayer() {
      playerGroup = new THREE.Group();

      // 몸통 (교복 상의)
      const bodyGeo = new THREE.BoxGeometry(0.56, 0.72, 0.32);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.7 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.88;
      playerGroup.add(body);

      // 백팩 (뒷모습 디테일)
      const bagGeo = new THREE.BoxGeometry(0.42, 0.5, 0.22);
      const bagMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
      const bag = new THREE.Mesh(bagGeo, bagMat);
      bag.position.set(0, 0.9, 0.24);
      playerGroup.add(bag);

      // 머리
      const headGeo = new THREE.SphereGeometry(0.24, 16, 16);
      const headMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.85 });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 1.48;
      playerGroup.add(head);

      // 다리
      const legGeo = new THREE.BoxGeometry(0.2, 0.52, 0.22);
      const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const leftLeg = new THREE.Mesh(legGeo, legMat);
      leftLeg.position.set(-0.14, 0.26, 0);
      leftLeg.name = 'leftLeg';
      const rightLeg = new THREE.Mesh(legGeo, legMat);
      rightLeg.position.set(0.14, 0.26, 0);
      rightLeg.name = 'rightLeg';
      playerGroup.add(leftLeg, rightLeg);

      // 손전등 (SpotLight)
      playerFlashlight = new THREE.SpotLight(0xfff4d6, 3.2, 20, Math.PI / 5.2, 0.55, 1.3);
      playerFlashlight.position.set(0.25, 1.15, -0.2);
      flashlightTarget = new THREE.Object3D();
      flashlightTarget.position.set(0, 1.0, -8);
      playerGroup.add(flashlightTarget);
      playerFlashlight.target = flashlightTarget;
      playerGroup.add(playerFlashlight);

      // 캐릭터 바로 주변 은은한 보강광 (백뷰 시인성 확보)
      const selfLight = new THREE.PointLight(0x93c5fd, 0.85, 5);
      selfLight.position.set(0, 1.6, 0.9);
      playerGroup.add(selfLight);

      playerGroup.position.set(player.x, 0, player.z);
      scene.add(playerGroup);
    }

    // 술래 (어두운 실루엣 + 붉게 빛나는 눈)
    function isSolidWall(c, r) {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
      const cell = MAZE_MAP[r][c];
      return cell === 1 || cell === 3 || cell === 4 || activeGates.some(g=>Math.floor(g.x/CELL_SIZE)===c&&Math.floor(g.z/CELL_SIZE)===r);
    }

    function resolveCircleWallCollision(x, z, radius) {
      let nx = x;
      let nz = z;
      const minC = Math.floor((nx - radius) / CELL_SIZE);
      const maxC = Math.floor((nx + radius) / CELL_SIZE);
      const minR = Math.floor((nz - radius) / CELL_SIZE);
      const maxR = Math.floor((nz + radius) / CELL_SIZE);

      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          if (!isSolidWall(c, r)) continue;
          const boxMinX = c * CELL_SIZE;
          const boxMaxX = (c + 1) * CELL_SIZE;
          const boxMinZ = r * CELL_SIZE;
          const boxMaxZ = (r + 1) * CELL_SIZE;

          const closestX = Math.max(boxMinX, Math.min(nx, boxMaxX));
          const closestZ = Math.max(boxMinZ, Math.min(nz, boxMaxZ));

          const dx = nx - closestX;
          const dz = nz - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < radius * radius) {
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const overlap = radius - dist;
              nx += (dx / dist) * overlap;
              nz += (dz / dist) * overlap;
            } else {
              nx += radius;
            }
          }
        }
      }
      return { x: nx, z: nz };
    }

    // 카메라가 벽 뒤로 넘어가지 않게 레이 스텝 체크
    function getSafeCameraPosition(targetX, targetY, targetZ, desiredX, desiredY, desiredZ) {
      const steps = 14;
      const margin = 0.25;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const px = targetX + (desiredX - targetX) * t;
        const pz = targetZ + (desiredZ - targetZ) * t;
        const c = Math.floor(px / CELL_SIZE);
        const r = Math.floor(pz / CELL_SIZE);
        if (solid(px,pz,activeGates)) {
          const safeT = Math.max(0.15, (i - 1) / steps - margin / 4);
          return {
            x: targetX + (desiredX - targetX) * safeT,
            y: targetY + (desiredY - targetY) * safeT,
            z: targetZ + (desiredZ - targetZ) * safeT
          };
        }
      }
      return { x: desiredX, y: desiredY, z: desiredZ };
    }

    // =========================================================================
    // 5. BFS 길찾기 (술래 AI)
    // =========================================================================
    function initAudio() {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    }

    function playHeartbeat(intensity) {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;
      const gainVal = 0.06 + intensity * 0.28;

      const playThump = (offset, freq) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(gainVal, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.19);
      };

      playThump(0, 72);
      playThump(0.18, 56);
    }

    // =========================================================================
    // 7. 입력 이벤트 등록 (PC + 모바일 터치)
    // =========================================================================
    function setupControls() {
      // 키보드
      window.addEventListener('keydown', (e) => {
        if (gameState !== 'playing') return;
        keys[e.code] = true;
        if(!e.repeat && e.code==='KeyR') act('interact');
        if(!e.repeat && e.code==='KeyT') act('scan');
        if(!e.repeat && e.code==='KeyG') act('gate');
        if(!e.repeat && e.code==='KeyC') toggleCraft();
        if(e.code==='KeyB') hold=true;
        if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          lookBackActive = true;
          elBtnLookback.classList.add('active');
        }
        if (e.code === 'KeyF' && gameState === 'playing') {
          triggerBoost();
        }
      });

      window.addEventListener('keyup', (e) => {
        keys[e.code] = false; if(e.code==='KeyB') hold=false;
        if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          lookBackActive = false;
          elBtnLookback.classList.remove('active');
        }
      });

      // 마우스 드래그 시점 회전 (PC)
      window.addEventListener('mousedown', (e) => {
        if (gameState !== 'playing' || e.target.closest('button')) return;
        isRightDragging = true;
        lastDragX = e.clientX;
      });
      window.addEventListener('mousemove', (e) => {
        if (!isRightDragging || gameState !== 'playing') return;
        const dx = e.clientX - lastDragX;
        lastDragX = e.clientX;
        player.yaw -= dx * 0.0055;
      });
      window.addEventListener('mouseup', () => {
        isRightDragging = false;
      });

      // 모바일 터치: 좌측 조이스틱
      const joyZone = document.getElementById('joystick-zone');
      const joyKnob = document.getElementById('joystick-knob');
      const maxDist = 42;

      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        updateJoystick(t, joyZone, joyKnob, maxDist);
      }, { passive: false });

      joyZone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === joyTouchId) {
            updateJoystick(t, joyZone, joyKnob, maxDist);
          }
        }
      }, { passive: false });

      const endJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === joyTouchId) {
            joyTouchId = null;
            joyVector = { x: 0, y: 0 };
            joyKnob.style.transform = 'translate(0px, 0px)';
          }
        }
      };
      joyZone.addEventListener('touchend', endJoy);
      joyZone.addEventListener('touchcancel', endJoy);

      // 모바일 터치: 우측 화면 드래그 시점 회전
      window.addEventListener('touchstart', (e) => {
        if (gameState !== 'playing' || e.target.closest('button') || e.target.closest('#joystick-zone')) return;
        for (const t of e.changedTouches) {
          if (t.clientX > window.innerWidth * 0.35 && camDragTouchId === null) {
            camDragTouchId = t.identifier;
            lastDragX = t.clientX;
          }
        }
      }, { passive: true });

      window.addEventListener('touchmove', (e) => {
        if (camDragTouchId === null || gameState !== 'playing') return;
        for (const t of e.changedTouches) {
          if (t.identifier === camDragTouchId) {
            const dx = t.clientX - lastDragX;
            lastDragX = t.clientX;
            player.yaw -= dx * 0.0075;
          }
        }
      }, { passive: true });

      window.addEventListener('touchend', (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === camDragTouchId) camDragTouchId = null;
        }
      });

      // 180° 뒤돌아보기 버튼
      const lbStart = (e) => {
        e.preventDefault();
        lookBackActive = true;
        elBtnLookback.classList.add('active');
      };
      const lbEnd = (e) => {
        e.preventDefault();
        lookBackActive = false;
        elBtnLookback.classList.remove('active');
      };
      elBtnLookback.addEventListener('mousedown', lbStart);
      elBtnLookback.addEventListener('mouseup', lbEnd);
      elBtnLookback.addEventListener('mouseleave', lbEnd);
      elBtnLookback.addEventListener('touchstart', lbStart, { passive: false });
      elBtnLookback.addEventListener('touchend', lbEnd, { passive: false });
      elBtnLookback.addEventListener('touchcancel', lbEnd, { passive: false });

      // 질주 버튼
      elBtnBoost.addEventListener('click', () => triggerBoost());
      elBtnBoost.addEventListener('touchstart', (e) => {
        e.preventDefault();
        triggerBoost();
      }, { passive: false });

      // 미니맵 토글
      document.getElementById('minimap-toggle-btn').addEventListener('click', () => {
        showMinimap = !showMinimap;
        elMinimapCanvas.style.display = showMinimap ? 'block' : 'none';
      });

      // 시작 / 재시작 버튼
      document.getElementById('btn-start').addEventListener('click', startGame);
      document.getElementById('btn-restart').addEventListener('click', () => location.reload());
    }

    function updateJoystick(touch, zone, knob, maxDist) {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = touch.clientX - cx;
      let dy = touch.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      joyVector.x = dx / maxDist;
      joyVector.y = dy / maxDist;
    }

    function formatTime(sec) {
      const s = Math.max(0, Math.ceil(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    function drawMinimap() {
      if (!showMinimap) return;
      const w = elMinimapCanvas.width;
      const h = elMinimapCanvas.height;
      const cellW = w / COLS;
      const cellH = h / ROWS;

      minimapCtx.clearRect(0, 0, w, h);
      minimapCtx.fillStyle = 'rgba(10, 14, 22, 0.9)';
      minimapCtx.fillRect(0, 0, w, h);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = MAZE_MAP[r][c];
          if (cell === 1 || cell === 3 || cell === 4) {
            minimapCtx.fillStyle = '#334155';
            minimapCtx.fillRect(c * cellW, r * cellH, cellW + 0.5, cellH + 0.5);
          } else if (cell === 2) {
            minimapCtx.fillStyle = '#10b981';
            minimapCtx.fillRect(c * cellW, r * cellH, cellW, cellH);
          }
        }
      }

      // 플레이어 표시
      const px = (player.x / (COLS * CELL_SIZE)) * w;
      const py = (player.z / (ROWS * CELL_SIZE)) * h;
      minimapCtx.fillStyle = '#38bdf8';
      minimapCtx.beginPath();
      minimapCtx.arc(px, py, 3.8, 0, Math.PI * 2);
      minimapCtx.fill();

      for(const q of state?.visible||[]) {minimapCtx.fillStyle=q.role==='runner'?'#34d399':'#ef4444';minimapCtx.beginPath();minimapCtx.arc(q.x/60*w,q.z/60*h,3.5,0,Math.PI*2);minimapCtx.fill()}
    }
    function onWindowResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);resizeOutline();
    }


const $=id=>document.getElementById(id);
const itemLabels={scan:'탐지기',smoke:'연막',decoy:'소음 미끼',light:'손전등',key:'비상구 카드'},itemInfo={scan:'술래의 윤곽선을 벽 너머로 3초 표시',smoke:'현재 위치에 연막 7초 · 시야 차단',decoy:'앞쪽에 가짜 소음 · 1초',light:'25초 동안 손전등 시야 확대',key:'비상구 앞에서 탈출 버튼을 누르면 자동 사용'},recipe={scan:2,smoke:2,decoy:1,light:1,key:4};
let ws,state,serverOffset=0,hold=false,lastSend=0,lastNotice='',lastInventory='',activeGates=[],selfModel=null,lastSound=0;
const models=new Map(),remoteModels=new Map(),boxObjects=new Map(),gateObjects=new Map(),lockerObjects=new Map();
const loader=new GLTFLoader();const smokeGroup=new THREE.Group();
const serverNow=()=>Date.now()+serverOffset;
const seconds=t=>Math.max(0,Math.ceil((t-serverNow())/1000));
const maskMat=new THREE.MeshBasicMaterial({color:0xffffff,fog:false});
let maskTarget,edgeScene,edgeCamera,edgeMat;
function initOutline(){
 maskTarget=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:true});
 edgeScene=new THREE.Scene();edgeCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 edgeMat=new THREE.ShaderMaterial({uniforms:{mask:{value:maskTarget.texture},pixel:{value:new THREE.Vector2(1,1)}},transparent:true,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
 fragmentShader:'uniform sampler2D mask;uniform vec2 pixel;varying vec2 uv0;void main(){float c=texture2D(mask,uv0).r;float n=0.0;for(int x=-1;x<=1;x++){for(int y=-1;y<=1;y++){n=max(n,texture2D(mask,uv0+vec2(float(x),float(y))*pixel).r);}}float a=clamp(n-c,0.0,1.0);gl_FragColor=vec4(1.0,0.86,0.08,a);}'});
 edgeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),edgeMat));resizeOutline();
}
function resizeOutline(){if(!maskTarget)return;const w=Math.max(1,Math.round(innerWidth)),h=Math.max(1,Math.round(innerHeight));maskTarget.setSize(w,h);edgeMat.uniforms.pixel.value.set(1/w,1/h)}
function renderScene(){
 renderer.render(scene,camera);
 if(gameState!=='playing'||!state?.scan?.length||!seconds(state.self.scanUntil))return;
 // Render only authorized target meshes into a separate silhouette mask, never the walls.
 const oldBg=scene.background;scene.background=new THREE.Color(0x000000);scene.overrideMaterial=maskMat;camera.layers.set(1);
 renderer.setRenderTarget(maskTarget);renderer.render(scene,camera);renderer.setRenderTarget(null);
 camera.layers.set(0);scene.overrideMaterial=null;scene.background=oldBg;
 renderer.autoClear=false;renderer.render(edgeScene,edgeCamera);renderer.autoClear=true;
}
function textSprite(text,fg,bg,width=1.1,height=.34){
 const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle=bg;x.beginPath();x.roundRect(5,6,502,116,28);x.fill();x.strokeStyle=fg;x.lineWidth=5;x.stroke();x.font='bold 72px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle=fg;x.fillText(text,256,68,490);
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false}));sprite.scale.set(width,height,1);return sprite;
}
const ringGeo=new THREE.RingGeometry(.82,1,48),swingGeo=new THREE.RingGeometry(.55,1.08,30,1,-Math.PI*.87,Math.PI*1.4);
function makeFX(g){const mat=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:0});const ring=new THREE.Mesh(ringGeo,mat);ring.rotation.x=-Math.PI/2;ring.position.y=.04;g.add(ring);const arc=new THREE.Mesh(swingGeo,mat.clone());arc.rotation.x=-Math.PI/2;arc.position.y=.86;g.add(arc);return {ring,arc}}
function animateFX(a,fx,boost,show){if(!a)return;const ring=a.fx.ring,arc=a.fx.arc;ring.visible=arc.visible=false;if(!show)return;const t=serverNow();if(fx&&fx.until>t){const u=Math.max(0,Math.min(1,(t-fx.start)/(fx.until-fx.start)));const attack=fx.kind==='attack'||fx.kind==='search';const o=attack?arc:ring;o.visible=true;o.material.opacity=(1-u)*.82;o.material.color.set(attack?0xffe4bd:fx.kind==='scan'?0xffdc38:fx.kind==='gate'?0x70d6ff:fx.kind==='smoke'?0xc3cbd6:0x75f2d5);o.scale.setScalar(attack?1.2: .35+u*2.4);if(attack)o.rotation.z=-.4+u*2.2}
 else if(boost>t){ring.visible=true;ring.material.color.set(0x9fe7ff);ring.material.opacity=.45;ring.scale.setScalar(.75+Math.sin(t*.02)*.15)}}

const smokeGeo=new THREE.SphereGeometry(3.5,12,8),smokeMat=new THREE.MeshBasicMaterial({color:0xa1a1aa,transparent:true,opacity:.48,depthWrite:false});
const send=v=>{if(ws?.readyState===1)ws.send(JSON.stringify(v))},act=(action,item)=>send({type:'action',action,item});
for(const [id,n] of Object.entries(HEROES))$('hero').add(new Option(n,id));
function getModel(hero){if(!models.has(hero))models.set(hero,loader.loadAsync('/models/'+hero+'.glb').catch(e=>{models.delete(hero);throw e}));return models.get(hero)}
function attachModel(g,hero,role){
 const placeholder=g===playerGroup?g.children.filter(o=>o.isMesh):[];
 const a={g,placeholder,loaded:false,lastX:g.position.x,lastZ:g.position.z,normal:true,scanned:false,fx:makeFX(g)};
 if(role==='seeker'){a.label=textSprite('술래','#fff','#b91c1c',.92,.33);a.label.position.y=2.12;g.add(a.label)}

 getModel(hero).then(m=>{
  const obj=clone(m.scene),b=new THREE.Box3().setFromObject(obj),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());
  // Match the reference screen-space footprint; chibi heads need a smaller world scale.
  const h=role==='seeker'?1.45:1.30,scale=Math.min(h/Math.max(.01,size.y),.84/Math.max(.01,size.x,size.z));
  obj.scale.setScalar(scale);obj.position.set(-center.x*scale,-b.min.y*scale,-center.z*scale);
  const orient=new THREE.Group();orient.rotation.y=-Math.PI;orient.add(obj);g.add(orient);
  // Retain the reference flashlight and fill light, remove only placeholder meshes.
  if(g===playerGroup)for(const o of a.placeholder||[])o.visible=false;
  a.obj=obj;a.orient=orient;
  a.mixer=new THREE.AnimationMixer(obj);
  a.idle=a.mixer.clipAction(m.animations.find(x=>x.name==='Idle')||m.animations[0]);
  a.walk=a.mixer.clipAction(m.animations.find(x=>x.name==='Walking')||m.animations[0]);
  a.run=a.mixer.clipAction(m.animations.find(x=>x.name==='Running')||m.animations[0]);
  const attackClip=m.animations.find(x=>x.name==='Punch_Combo')||m.animations.find(x=>x.name==='Attack')||m.animations[0];a.attack=a.mixer.clipAction(THREE.AnimationUtils.subclip(attackClip,'HideSeekAttack',0,22,30));
  a.skill=a.mixer.clipAction(m.animations.find(x=>x.name==='Skill_02_InPlace_QA')||m.animations[0]);
  a.current=a.idle;a.current.play();a.loaded=true;setModelLayers(a);

 }).catch(e=>{console.error('GLB load',hero,e);$('notice-line').textContent='캐릭터 리소스 로드 실패';$('notice-line').classList.remove('hidden')});return a
}
function setModelLayers(a){if(a.obj)a.obj.traverse(o=>{if(o.isMesh){o.layers.disableAll();if(a.normal)o.layers.enable(0);if(a.scanned)o.layers.enable(1)}});if(a.label)a.label.visible=a.normal}
function modelMotion(a,dt,moving,running,fx){if(!a?.loaded)return;const active=fx&&fx.until>serverNow()&&fx.kind!=='boost';const next=active?(['attack','search'].includes(fx.kind)?a.attack:a.skill):moving?(running?a.run:a.walk):a.idle;
 const key=active?fx.start:0;if(next!==a.current||key!==a.fxKey){a.current.fadeOut(.06);next.reset().setEffectiveTimeScale(active?next.getClip().duration/Math.max(.2,(fx.until-fx.start)/1000):1).setLoop(active?THREE.LoopOnce:THREE.LoopRepeat,active?1:Infinity);next.clampWhenFinished=!!active;next.fadeIn(.06).play();a.current=next;a.fxKey=key}a.mixer.update(dt)}

const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.82,...extra});
function mesh(group,w,h,d,x,y,z,mat){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);group.add(o);return o}
function buildProps(){
 const metal=material(0x4a6168,{metalness:.15}),dark=material(0x1f292e),handle=material(0x9ca3af),wood=material(0x71502f),trim=material(0xa58252);
 for(const l of lockers){const g=new THREE.Group();g.position.set(l.x,0,l.z);g.rotation.y=l.yaw;scene.add(g);mesh(g,LOCKER_WIDTH,1.96,.62,0,.98,0,metal);mesh(g,.77,1.86,.025,0,.98,-.325,dark);mesh(g,.72,1.80,.03,0,.98,-.345,metal);for(let i=0;i<4;i++)mesh(g,.46,.025,.02,0,1.6-i*.07,-.37,dark);mesh(g,.045,.19,.05,.27,.94,-.38,handle);const num=textSprite(l.id.split('-').at(-1),'#dce8ea','#25343c',.22,.14);num.position.set(0,1.8,-.39);g.add(num);lockerObjects.set(l.id,g)}
 for(const c of crates){const g=new THREE.Group();g.position.set(c.x,0,c.z);g.rotation.y=c.yaw;mesh(g,.83,.75,.77,0,.375,0,wood);for(const x of [-.32,.32])mesh(g,.085,.79,.81,x,.375,0,trim);mesh(g,.83,.08,.82,0,.375,0,trim);scene.add(g);boxObjects.set(c.id,g)}
 for(const b of gates){const g=new THREE.Group();g.position.set(b.x,0,b.z);mesh(g,3.95,3.35,3.95,0,1.675,0,material(0x555d61,{metalness:.3}));g.visible=false;scene.add(g);gateObjects.set(b.id,g)}
 // Clearly identify the rescue point, rather than an unexplained yellow plate.
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#173746';x.fillRect(0,0,256,256);x.strokeStyle='#8cd7ef';x.lineWidth=9;x.strokeRect(5,5,246,246);x.fillStyle='#8cd7ef';x.font='bold 46px sans-serif';x.textAlign='center';x.fillText('감옥',128,113);x.font='bold 29px sans-serif';x.fillText('구조 구역',128,164);const map=new THREE.CanvasTexture(c);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(2.5,2.5),new THREE.MeshBasicMaterial({map}));floor.rotation.x=-Math.PI/2;floor.position.set(jail.x,.025,jail.z);scene.add(floor);
 const sign=textSprite('감옥 · 구조','#d2f3ff','#16485c',1.8,.42);sign.position.set(jail.x,2.18,jail.z);scene.add(sign,smokeGroup);
 const gateMat=material(0x485861,{metalness:.45});for(const g of gateObjects.values()){for(let j=0;j<5;j++)mesh(g,3.99,.065,3.99,0,.3+j*.65,0,gateMat)}

}
function startGame(){
 if(ws?.readyState===1)return;initAudio();$('lobby-error').textContent='접속 중…';$('btn-start').disabled=true;
 getModel($('hero').value).catch(()=>{});
 ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host);
 ws.onopen=()=>send({type:'join',name:$('name').value,hero:$('hero').value,code:$('code').value});
 ws.onmessage=e=>{const v=JSON.parse(e.data);if(v.type==='error'){$('lobby-error').textContent=v.message;showLine('notice-line',v.message);if(!state)ws.close();return}const previous=state;state=v;if(v.serverTime)serverOffset=v.serverTime-Date.now();
 if(v.phase==='lobby'){renderLobby(v);return}
 if(v.phase==='ended'){endGame(v);return}
 if(gameState!=='playing'){gameState='playing';player.yaw=v.self.yaw;player.x=v.self.x;player.z=v.self.z;playerGroup.position.set(player.x,0,player.z);selfModel=attachModel(playerGroup,v.self.hero,v.self.role);camera.position.set(player.x,2.15,player.z+2);elTitleOverlay.classList.add('hidden');elHudTop.classList.remove('hidden');elTouchControls.classList.remove('hidden');elPcHints.classList.remove('hidden');$('online-controls').classList.remove('hidden');try{screen.orientation?.lock?.('landscape')?.catch(()=>{})}catch{}}
 if(previous?.self?.hidden!==v.self.hidden||previous?.self?.status!==v.self.status||dist(player,v.self)>3){player.x=v.self.x;player.z=v.self.z}
 renderSnapshot(v)
 };
 ws.onclose=()=>{if(gameState==='playing')endGame({winner:'cancelled',self:state?.self});else{$('lobby-error').textContent='연결 종료 · 다시 시도해 주세요';$('btn-start').disabled=false}}
}
function renderLobby(v){for(const q of v.roster)getModel(q.hero).catch(()=>{});$('joinform').classList.add('hidden');$('room').classList.remove('hidden');$('lobby-error').textContent='';$('roomcode').textContent='초대 코드 '+v.code;$('room-roster').replaceChildren(...v.roster.map(p=>{const e=document.createElement('div');e.textContent=p.name+' · '+HEROES[p.hero]+' · '+(p.ready?'준비 완료':'대기');return e}));const p=v.roster.find(q=>q.id===v.id);$('ready').textContent=p.ready?'준비 취소':'준비 완료';$('room-start').classList.toggle('hidden',v.host!==v.id);$('room-start').disabled=v.roster.length<2||!v.roster.every(q=>q.ready)}
$('ready').onclick=()=>{let p=state.roster.find(q=>q.id===state.id);send({type:'ready',hero:p.hero,ready:!p.ready})};$('room-start').onclick=()=>send({type:'start'});
function showLine(id,v){const e=$(id);e.textContent=v||'';e.classList.toggle('hidden',!v)}
function renderSnapshot(v){
 const p=v.self;activeGates=gates.filter(g=>v.gates.includes(g.id));timeLeft=v.remaining;
 elTimerText.textContent=formatTime(timeLeft);$('role-label').textContent=p.role==='seeker'?'생존 도망자':'술래 거리';
 $('objective').textContent=p.role==='seeker'?'도망자 전원 검거':'5분 생존 또는 비상구 탈출';
 $('status-line').textContent=(p.role==='seeker'?'술래':'도망자')+' · '+HEROES[p.hero]+' · '+(v.phase==='hide'?'은신 준비':v.roster.filter(q=>q.role==='runner'&&q.status==='active').length+'명 생존');
 showLine('notice-line',p.notice|| (p.status==='caught'?'검거됨 · 아군 구출 대기':p.status==='escaped'?'탈출 완료 · 경기 종료 대기':''));
 $('locker-slit').classList.toggle('hidden',!p.hidden);$('breath-line').classList.toggle('hidden',!p.hidden);$('breath-meter').value=p.breath;
 $('status-line').classList.toggle('seeker-status',p.role==='seeker');
 $('hold').classList.toggle('hidden',!p.hidden);$('craft').classList.toggle('hidden',p.role==='seeker');$('radar').classList.toggle('hidden',p.role!=='seeker');$('gate').classList.toggle('hidden',p.role!=='seeker');updateSkillHUD(p,v);
 const nearSeeker=v.visible.find(q=>q.role==='seeker');let danger=nearSeeker?Math.max(0,1-dist(p,nearSeeker)/14):0;
 if(p.role==='seeker')elDistanceText.textContent=v.roster.filter(q=>q.role==='runner'&&q.status==='active').length+'명';
 else elDistanceText.textContent=nearSeeker?dist(p,nearSeeker).toFixed(1)+'m':'안전';
 elDistanceText.style.color=danger>.6?'#f87171':danger>.2?'#fbbf24':'#34d399';elDangerVignette.style.opacity=danger*.75;
 const shown=new Set(v.visible.map(q=>q.id)),projected=new Set(v.scan.map(q=>q.id));
 const authorized=new Map([...v.scan,...v.visible].map(q=>[q.id,q]));
 for(const q of authorized.values()){let a=remoteModels.get(q.id);if(!a){const g=new THREE.Group();g.position.set(q.x,0,q.z);scene.add(g);a=attachModel(g,q.hero,q.role);remoteModels.set(q.id,a)}
 const wasVisible=a.g.visible&&a.normal,wasScan=a.scanned;a.normal=shown.has(q.id);a.scanned=projected.has(q.id);if(!wasVisible&&!wasScan)a.g.position.set(q.x,0,q.z);a.tx=q.x;a.tz=q.z;a.yaw=q.yaw;a.action=q.fx;a.boostUntil=q.boostUntil;a.g.visible=true;setModelLayers(a)}
 for(const [id,a] of remoteModels)if(!authorized.has(id)){a.g.visible=false;a.normal=a.scanned=false;setModelLayers(a)}
 for(const b of v.boxes){const g=boxObjects.get(b.id);g.visible=b.hp>0;g.rotation.z=b.hp===1?.08:0}for(const [id,g] of gateObjects)g.visible=v.gates.includes(id);
 smokeGroup.clear();for(const q of v.smokes){const m=new THREE.Mesh(smokeGeo,smokeMat);m.position.set(q.x,1.25,q.z);smokeGroup.add(m)}
 const inventory=JSON.stringify([p.materials,p.items,p.role]);if(inventory!==lastInventory){lastInventory=inventory;$('inventory-bar').replaceChildren();$('craft-panel').replaceChildren();if(p.role==='runner'){
 const span=document.createElement('span');span.className='material-count';span.textContent='재료 '+p.materials;$('inventory-bar').append(span);
 const heading=document.createElement('strong');heading.textContent='아이템 제작';$('craft-panel').append(heading);
 for(const [k,n] of Object.entries(itemLabels)){
 if(p.items[k]){const b=document.createElement('button');b.textContent=n+' ×'+p.items[k]+(k==='key'?' · 자동':' · 사용');b.title=itemInfo[k];b.disabled=k==='key';b.onclick=()=>act('use',k);$('inventory-bar').append(b)}
 const c=document.createElement('button');const title=document.createElement('strong');title.textContent=n+' · 재료 '+recipe[k];const desc=document.createElement('small');desc.textContent=itemInfo[k];c.append(title,desc);c.disabled=p.materials<recipe[k];c.onclick=()=>{act('craft',k);$('craft-panel').classList.add('hidden')};$('craft-panel').append(c)}
 const close=document.createElement('button');close.textContent='닫기';close.onclick=toggleCraft;$('craft-panel').append(close)}}
 const l=nearbyLocker(p,activeGates);
 const nearBox=crates.filter(x=>v.boxes.find(b=>b.id===x.id)?.hp&&dist(p,x)<=2.1&&clear(p,x,activeGates)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
 const label=p.hidden?'나가기':l?(p.role==='seeker'?'캐비넷 수색':'캐비넷 숨기'):p.role==='seeker'?'공격 / 검거':dist(p,jail)<2.5&&clear(p,jail,activeGates)?'아군 구출':dist(p,exit)<2.5&&clear(p,exit,activeGates)?'비상구 탈출':nearBox?'상자 공격':'상호작용';
 $('interact').textContent=label;
 $('interact').disabled=p.status!=='active'||(p.role==='seeker'&&v.phase==='hide')||p.lockUntil>serverNow();
 const sound=v.sounds.sort((a,b)=>b.strength-a.strength)[0];if(sound){const angle=sound.angle-player.yaw,dir=Math.sin(angle)>.4?'오른쪽':Math.sin(angle)<-.4?'왼쪽':Math.cos(angle)>0?'뒤':'앞';showLine('sound-line',dir+' · '+sound.kind);if(Date.now()-lastSound>450){lastSound=Date.now();playSound(sound,angle)}}else showLine('sound-line','');
}
function playSound(s,a){if(!audioCtx||audioCtx.state!=='running')return;const o=audioCtx.createOscillator(),g=audioCtx.createGain(),pan=audioCtx.createStereoPanner();o.type='triangle';o.frequency.value=s.kind==='상자'?100:62;g.gain.setValueAtTime(.045*s.strength,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.15);pan.pan.value=Math.sin(a);o.connect(g).connect(pan).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.16)}
function updateSkillHUD(p,v){
 const disabled=p.status!=='active'||(p.role==='seeker'&&v.phase==='hide')||p.hidden||p.lockUntil>serverNow();
 function label(id,name,end,cd){const b=$(id);const active=seconds(end||0),wait=seconds(cd||0);b.dataset.state=active?'active':wait?'cooldown':'ready';b.disabled=!!(disabled||active||wait);b.querySelector('.skill-time').textContent=active?'사용 중 '+active+'s':wait?'재사용 '+wait+'s':'사용 가능'}
 label('radar','투시',p.scanUntil,p.cool.scan);label('gate','봉쇄',p.gateUntil,p.cool.gate);label('btn-boost','질주',p.role==='seeker'&&p.scan?0:p.boostUntil,p.cool.boost);
 if(p.role==='seeker'&&p.scan)elBtnBoost.disabled=true;
 const statuses=Object.keys(itemLabels).filter(k=>k!=='key'&&p.role==='runner'&&seconds(p[k+'Until']||0)>0).map(k=>itemLabels[k]+' '+seconds(p[k+'Until'])+'s');
 showLine('item-status',statuses.length?'사용 중 · '+statuses.join(' / '):'');
}
function triggerBoost(){if(gameState==='playing'&&!(state?.self.cool.boost>serverNow()))act('boost')}
function toggleCraft(){if(state?.self?.role==='runner')$('craft-panel').classList.toggle('hidden')}
$('interact').onclick=()=>act('interact');$('craft').onclick=toggleCraft;$('radar').onclick=()=>act('scan');$('gate').onclick=()=>act('gate');$('hold').onpointerdown=e=>{e.preventDefault();$('hold').setPointerCapture(e.pointerId);hold=true};$('hold').onpointerup=$('hold').onpointercancel=()=>hold=false;
addEventListener('blur',()=>{for(const k of Object.keys(keys))keys[k]=false;joyVector={x:0,y:0};hold=false;lookBackActive=false;isRightDragging=false});
function updatePlayer(dt){
 const p=state.self;if(!p)return;
 if(keys.KeyQ)player.yaw+=2.4*dt;if(keys.KeyE)player.yaw-=2.4*dt;
 let moveX=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joyVector.x,moveZ=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+joyVector.y;
 const len=Math.hypot(moveX,moveZ);if(len>1){moveX/=len;moveZ/=len}
 const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw),dx=moveX*cos+moveZ*sin,dz=-moveX*sin+moveZ*cos;
 const boost=(p.boostUntil||0)>serverNow()&&!(p.role==='seeker'&&p.scan);updateSkillHUD(p,state);
 // Server snapshots anchor position. Short visual prediction keeps reference controls responsive.
 const moving=p.status==='active'&&!p.hidden&&!(p.role==='seeker'&&state.phase==='hide')&&!(p.lockUntil>serverNow());
 if(moving){const speed=(p.role==='seeker'?5.9:5.4)*(boost?1.6:1);const x=player.x+dx*speed*dt,z=player.z+dz*speed*dt;if(canMove(x,player.z,activeGates))player.x=x;if(canMove(player.x,z,activeGates))player.z=z}
 const cx=player.x+(p.x-player.x)*Math.min(1,dt*8),cz=player.z+(p.z-player.z)*Math.min(1,dt*8);if(p.hidden||p.status!=='active'||!canMove(player.x,player.z,activeGates)){player.x=p.x;player.z=p.z}else{if(canMove(cx,player.z,activeGates))player.x=cx;if(canMove(player.x,cz,activeGates))player.z=cz}
 if(performance.now()-lastSend>=50){lastSend=performance.now();send({type:'input',x:dx,z:dz,yaw:player.yaw,hold})}
 playerGroup.position.set(player.x,0,player.z);playerGroup.rotation.y=player.yaw;playerGroup.visible=p.status==='active'&&!p.hidden;modelMotion(selfModel,dt,moving&&len>.08,boost,p.fx);animateFX(selfModel,p.fx,p.boostUntil,playerGroup.visible);
 playerFlashlight.intensity=p.light?5.5:3.2;playerFlashlight.distance=p.light?28:20;
 const camDist=3.2,camHeight=2.15,viewYaw=lookBackActive?player.yaw+Math.PI:player.yaw;
 if(p.hidden){const l=lockers.find(x=>x.id===p.hidden),angle=l?.yaw||0;const fx=-Math.sin(angle),fz=-Math.cos(angle);camera.position.set(p.x+fx*.44,1.58,p.z+fz*.44);camera.lookAt(p.x+fx*5,1.58,p.z+fz*5)}
 else{const safePos=getSafeCameraPosition(player.x,1.5,player.z,player.x+Math.sin(viewYaw)*camDist,camHeight,player.z+Math.cos(viewYaw)*camDist);camera.position.lerp(new THREE.Vector3(safePos.x,safePos.y,safePos.z),Math.min(1,dt*16));camera.lookAt(player.x-Math.sin(viewYaw)*4,1.35,player.z-Math.cos(viewYaw)*4);if(Math.hypot(camera.position.x-player.x,camera.position.z-player.z)<.8)playerGroup.visible=false}
 for(const a of remoteModels.values())if(a.g.visible){const moving=Math.hypot(a.g.position.x-a.tx,a.g.position.z-a.tz)>.05;a.g.position.x+=(a.tx-a.g.position.x)*Math.min(1,dt*15);a.g.position.z+=(a.tz-a.g.position.z)*Math.min(1,dt*15);a.g.rotation.y=a.yaw;modelMotion(a,dt,moving,a.boostUntil>serverNow(),a.action);animateFX(a,a.action,a.boostUntil,a.normal)}
 const seeker=state.visible.find(q=>q.role==='seeker');if(seeker&&p.role==='runner'){const d=dist(p,seeker);if(d<14){heartbeatTimer-=dt;if(heartbeatTimer<=0){const intensity=1-d/14;playHeartbeat(intensity);heartbeatTimer=1.2-intensity*.8}}}
}
function endGame(v){gameState='ended';elDangerVignette.style.opacity='0';elHudTop.classList.add('hidden');elTouchControls.classList.add('hidden');elPcHints.classList.add('hidden');$('online-controls').classList.add('hidden');$('locker-slit').classList.add('hidden');elResultOverlay.classList.remove('hidden');$('result-badge').textContent='경기 종료';$('result-title').textContent=v.winner==='cancelled'?'경기 무효':v.winner==='runner'?'도망자 승리!':'술래 승리!';$('result-desc').textContent=v.winner==='cancelled'?'참가자 연결이 종료되었습니다.':'게임이 종료되었습니다.';$('result-time').textContent=formatTime(timeLeft);$('result-status').textContent=v.self?.status==='escaped'?'탈출':v.self?.status==='caught'?'검거':v.winner==='cancelled'?'무효':'종료'}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(gameState==='playing'){updatePlayer(dt);drawMinimap()}else if(gameState==='title'){const t=performance.now()*.0004;camera.position.set(player.x+Math.sin(t)*2.5,2.3,player.z+3.2);camera.lookAt(player.x,1.3,player.z-4)}if(exitGlowLight)exitGlowLight.intensity=2+Math.sin(performance.now()*.005)*.6;renderScene()}
initScene();initOutline();setupControls();animate();


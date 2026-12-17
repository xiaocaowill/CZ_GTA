// ============================================================================
// 10_ui_hud.js — GTA HUD (HP/Armor/Combo/Missions/Kills), Shops & 3D Tours
// ============================================================================

function createInterfaceManager(callbacks) {
  const { BRIDGE_DEFS, LAND_RECTS, ROAD_SEGMENTS } = window.BridgeTopology;
  const { BRIDGE_LORE, STORY_MISSIONS, PROPERTIES_DATA, WEAPONS_DATA, OUTFITS_DATA, BOUNTY_ZONES } = window.BridgeLore;
  const el = (id) => document.getElementById(id);

  const uiRoot = document.getElementById('app-ui');
  uiRoot.innerHTML = `
    <div id="launch-overlay">
      <div class="launch-card">
        <span class="launch-badge">OFFLINE CLASSROOM EDITION · 3D GLB + GTA SANDBOX</span>
        <h1 class="launch-title">桥境 · 开放世界 GTA 终极版</h1>
        <p class="launch-sub">
          全离线点击即玩版！实装 <strong>高精度 GLB 骨骼角色与法拉利 458 超跑</strong>、<strong>NPC 可拔刀斩杀与爆金币</strong>、
          <strong>5 大剧情任务契约</strong>、<strong>6 座可推门进入室内建筑</strong>、<strong>武装直升机空袭</strong>，以及 <strong>10 大真实桥梁 3D 环绕讲解（无题目无实验）</strong>。
        </p>
        <div class="feature-grid">
          <div class="feature-item"><strong>全 NPC 斩杀与连斩</strong>[1] 龙牙高频太刀 + [Q] 9米疾风居合突进斩，配合霰弹/狙击/RPG/撞飞路人爆美金与连斩加成！</div>
          <div class="feature-item"><strong>真 3D 骨骼与法拉利</strong>实装 Soldier/Michelle 骨骼动作模型与 Ferrari 458 超跑，搭配教室电脑自适应高帧率引擎</div>
          <div class="feature-item"><strong>5 章 GTA 剧情任务</strong>码头夺车令、开启桥生死飞跃、武装直升机空袭、百米索塔狙击跳伞、五星大突围！</div>
          <div class="feature-item"><strong>实景 3D 桥梁讲解</strong>告别做题与考核！10 座桥梁全部支持 4 机位 3D 运镜讲解、受力透视与语音解说</div>
        </div>
        <div class="load-bar-wrap"><div id="load-progress"></div></div>
        <div id="load-status">正在离线加载 3D 骨骼模型与法拉利超跑...</div>
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <button id="btn-start-free" class="btn btn-primary" disabled>立即进入开放世界</button>
          <button id="btn-reset-save" class="btn hidden">重置游戏存档</button>
          <span id="save-summary" style="font-size:12.5px;color:#94a3b8;"></span>
        </div>
        <div style="margin-top:12px;font-size:12px;color:#64748b;line-height:1.6;">
          操作：<kbd>WASD</kbd> 移动/驾驶 · <kbd>双击 W</kbd> 步行疾跑 · <kbd>Shift</kbd> 冲刺/氮气 · <kbd>Space</kbd> 跳/开伞/直升机上升 ·
          <kbd>左键</kbd> 挥刀/开火/机炮 · <kbd>Q</kbd> 太刀居合突进斩 · <kbd>右键</kbd> 瞄准/8x狙击/导弹 ·
          <kbd>1-7</kbd> 切武器 · <kbd>F</kbd> 上下车/开飞机 · <kbd>E</kbd> 进屋/买房/导览 · <kbd>J</kbd> 剧情任务 · <kbd>B</kbd> 桥梁导览 · <kbd>M</kbd> 全图传送 · <kbd>K</kbd> 存档管理 · <kbd>T</kbd> 设置 · <kbd>Y</kbd> 联机 · <kbd>R</kbd> 自杀
        </div>
      </div>
    </div>

    <div id="hud" class="hidden">
      <div id="crosshair"></div>
      <div id="sniper-scope" class="hidden"></div>

      <div class="hud-top-left">
        <div class="loc-box glass-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div id="hud-loc-title" class="loc-title">桥境中心都会广场</div>
            <span id="hud-fps" style="font-size:11.5px;color:#4ade80;font-weight:700;margin-left:10px;">60 FPS</span>
          </div>
          <div id="hud-loc-sub" class="loc-sub">前方玻璃博物馆，左侧停机坪武装直升机，右侧法拉利与枪店</div>
          <div class="hud-chip-row">
            <button id="btn-clear-stars" class="chip-btn">消星 [P]</button>
          </div>
        </div>

        <div id="hud-mission" class="mission-box glass-panel hidden">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong id="mis-title" style="font-size:13px;color:#fbbf24;">当前任务</strong>
            <button id="btn-mis-abort" class="btn btn-sm interactive" style="padding:2px 7px;font-size:11px;">放弃</button>
          </div>
          <div id="mis-obj" style="font-size:12.5px;color:#f8fafc;margin-top:4px;"></div>
          <div id="mis-dist" style="font-size:11.5px;color:#38bdf8;margin-top:2px;"></div>
        </div>
      </div>

      <div id="hud-combo" class="hidden"></div>
      <div id="hud-toast" class="hidden"></div>

      <div class="hud-top-right">
        <div class="gta-wallet-box glass-panel">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <span id="hud-kills" style="font-size:12px;color:#f43f5e;font-weight:800;">斩杀: 0</span>
            <span id="hud-cash" class="cash-val">$35,000</span>
          </div>
          <div class="vitals-row">
            <div class="vital-bar-bg" title="生命值 HP"><div id="bar-hp" class="hp-fill" style="width:100%;"></div></div>
            <div class="vital-bar-bg" title="防弹衣 Armor"><div id="bar-arm" class="arm-fill" style="width:100%;"></div></div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
            <span id="hud-weapon" style="font-size:12px;color:#7dd3fc;">[1] 龙牙高频太刀</span>
            <span id="hud-stars" class="wanted-stars">☆☆☆☆☆</span>
          </div>
        </div>
        <div class="hud-menu-row">
          <button id="btn-open-missions" class="btn btn-purple btn-sm interactive">剧情任务 [J]</button>
          <button id="btn-open-modes" class="btn btn-emerald btn-sm interactive">玩法大厅 [G]</button>
          <button id="btn-open-map" class="btn btn-primary btn-sm interactive">全图传送 [M]</button>
          <button id="btn-open-codex" class="btn btn-amber btn-sm interactive">桥梁导览 [B]</button>
          <button id="btn-open-save" class="btn btn-amber btn-sm interactive">存档 [K]</button>
          <button id="btn-open-multiplayer" class="btn btn-primary btn-sm interactive">联机 [Y]</button>
          <button id="btn-open-settings" class="btn btn-sm interactive">设置 [T]</button>
        </div>
      </div>

      <div id="hud-race" class="glass-panel hidden">
        <div style="font-size:12px;color:#34d399;font-weight:800;">十桥法拉利争霸赛</div>
        <div id="race-time" style="font-size:22px;font-weight:900;color:#f8fafc;">00:00.0</div>
        <div id="race-gate" style="font-size:12px;color:#7dd3fc;">检查点: 0 / 12</div>
        <button id="btn-race-stop" class="btn btn-sm interactive" style="margin-top:6px;width:100%;">结束比赛</button>
      </div>

      <div class="hud-bottom-left">
        <div class="minimap-frame"><canvas id="minimap-canvas" width="180" height="180"></canvas></div>
        <div style="font-size:11px;color:#94a3b8;background:rgba(10,18,32,0.78);padding:2px 10px;border-radius:999px;">
          金:房产 · 红:目标/黑帮 · 蓝:载具
        </div>
      </div>

      <div id="mp-chat-panel" class="glass-panel interactive hidden">
        <div id="mp-chat-messages"></div>
        <div id="mp-chat-form">
          <input id="mp-chat-input" type="text" maxlength="200" autocomplete="off" placeholder="按 Enter 开始聊天" />
          <button id="btn-mp-chat-send" class="btn btn-primary btn-sm">发送</button>
        </div>
      </div>

      <div id="weapon-hotbar" class="weapon-hotbar glass-panel"></div>

      <div class="hud-bottom-right">
        <div id="hud-prompt" class="hidden"></div>
        <div class="vehicle-card glass-panel">
          <div id="hud-mode-label" style="font-size:12px;color:#94a3b8;">步行自由模式 (3P)</div>
          <div id="hud-speed" class="speed-num">0 <span style="font-size:13px;color:#cbd5e1;">km/h</span></div>
          <div id="hud-coords" style="font-size:11px;color:#64748b;">X: 0 · Y: 6.0 · Z: 26</div>
        </div>
      </div>
    </div>

    <!-- 3D Bridge Cinema Tour Bar -->
    <div id="tour-overlay" class="glass-panel hidden">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div>
          <span id="tour-bridge-name" style="font-size:17px;font-weight:800;color:#fbbf24;"></span>
          <span id="tour-shot-title" style="font-size:13.5px;color:#38bdf8;margin-left:10px;font-weight:700;"></span>
        </div>
        <button id="btn-tour-exit" class="btn btn-danger btn-sm">退出导览 [ESC]</button>
      </div>
      <p id="tour-text" style="margin:0 0 12px;font-size:13.5px;line-height:1.6;color:#e2e8f0;"></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <div id="tour-shot-pills" style="display:flex;gap:6px;"></div>
        <button id="btn-tour-stress" class="btn btn-sm">切换受力透视 [X]</button>
        <button id="btn-tour-voice" class="btn btn-sm">语音朗读 🔊</button>
        <button id="btn-tour-bascule" class="btn btn-emerald btn-sm hidden">升起/合拢实景开启桥</button>
        <button id="btn-tour-next" class="btn btn-primary btn-sm" style="margin-left:auto;">下一机位讲解 →</button>
      </div>
    </div>

    <div id="modal-missions" class="modal-backdrop hidden">
      <div class="modal-box">
        <div class="modal-header">
          <div class="modal-title">GTA 五大剧情契约任务 & 街头无双挑战 [J]</div>
          <button id="btn-close-missions" class="btn btn-sm">关闭 [ESC]</button>
        </div>
        <div id="missions-list" class="bridge-list"></div>
      </div>
    </div>

    <div id="modal-map" class="modal-backdrop hidden">
      <div class="modal-box">
        <div class="modal-header">
          <div class="modal-title">桥境开放世界全图与一键传送 [M]</div>
          <div style="display:flex;gap:8px;">
            <button id="btn-summon-car" class="btn btn-amber btn-sm">召唤法拉利 458</button>
            <button id="btn-summon-heli" class="btn btn-emerald btn-sm">召唤武装直升机</button>
            <button id="btn-close-map" class="btn btn-sm">关闭 [ESC]</button>
          </div>
        </div>
        <div class="map-layout">
          <div><canvas id="worldmap-canvas" width="480" height="480"></canvas></div>
          <div id="map-list" class="bridge-list"></div>
        </div>
      </div>
    </div>

    <div id="modal-codex" class="modal-backdrop hidden">
      <div class="modal-box">
        <div class="modal-header">
          <div class="modal-title">十大经典桥梁全景图鉴 & 3D 实景环绕讲解 [B]</div>
          <button id="btn-close-codex" class="btn btn-sm">关闭 [ESC]</button>
        </div>
        <div id="codex-grid" class="codex-grid"></div>
      </div>
    </div>

    <div id="modal-modes" class="modal-backdrop hidden">
      <div class="modal-box">
        <div class="modal-header">
          <div class="modal-title">开放世界多元玩法大厅 [G]</div>
          <button id="btn-close-modes" class="btn btn-sm">关闭 [ESC]</button>
        </div>
        <div id="modes-body"></div>
      </div>
    </div>

    <div id="modal-shop" class="modal-backdrop hidden">
      <div class="modal-box" style="width:min(720px,95vw);">
        <div class="modal-header">
          <div id="shop-title" class="modal-title">室内交互终端</div>
          <button id="btn-close-shop" class="btn btn-sm">关闭 [ESC]</button>
        </div>
        <div id="shop-body"></div>
      </div>
    </div>

    <div id="modal-save" class="modal-backdrop hidden">
      <div class="modal-box" style="width:min(840px,95vw);max-height:88vh;overflow-y:auto;">
        <div class="modal-header">
          <div class="modal-title">高级存档管理 · 多存档位 [K]</div>
          <button id="btn-close-save" class="btn btn-sm">关闭 [ESC]</button>
        </div>
        <div id="save-modal-info" style="margin-bottom:12px;"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button id="btn-save-now" class="btn btn-emerald btn-sm">保存到当前存档</button>
          <input id="new-save-name" type="text" maxlength="30" placeholder="新存档名称（可选）" style="min-width:170px;padding:7px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.85);color:#e2e8f0;font-size:12.5px;" />
          <button id="btn-new-save" class="btn btn-purple btn-sm">新建存档并写入</button>
          <button id="btn-export-save" class="btn btn-amber btn-sm">写入存档文件 (.json)</button>
          <button id="btn-import-save" class="btn btn-purple btn-sm">读取存档文件</button>
          <button id="btn-reset-save-hud" class="btn btn-danger btn-sm">清空所有存档</button>
          <input id="save-file-input" type="file" accept=".json,application/json" class="hidden" />
        </div>
        <div id="save-slot-list" style="margin-top:12px;display:flex;flex-direction:column;gap:8px;"></div>
        <p style="margin:12px 0 0;font-size:12px;color:#94a3b8;line-height:1.6;">
          说明：每个存档位独立保存进度；“写入此存档”会覆盖该存档位并设为当前自动保存目标，
          “读取”会恢复现金、武器、房产、任务、玩家位置、血量护甲、通缉星级、昼夜、载具与任务进度；
          游戏每 20 秒自动写入当前存档位；“写入存档文件”会下载 .json 备份，“读取存档文件”会作为新存档导入并立即读取。
        </p>
      </div>
    </div>

    <div id="modal-settings" class="modal-backdrop hidden">
      <div class="modal-box" style="width:min(700px,95vw);max-height:88vh;overflow-y:auto;">
        <div class="modal-header">
          <div class="modal-title">游戏设置 [T]</div>
          <button id="btn-close-settings" class="btn btn-sm">关闭 [ESC]</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:800;color:#38bdf8;font-size:13px;margin-top:2px;">画面设置</div>
          <div class="bridge-row" style="align-items:center;">
            <div>
              <div style="font-weight:700;font-size:13.5px;">画面品质</div>
              <div style="font-size:11.5px;color:#94a3b8;">教室极速降低分辨率与阴影贴图；旗舰画质提升分辨率与阴影清晰度</div>
            </div>
            <div id="settings-quality-group" style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-sm" data-quality="0">教室极速</button>
              <button class="btn btn-sm" data-quality="1">高清平衡</button>
              <button class="btn btn-sm" data-quality="2">旗舰画质</button>
            </div>
          </div>
          <div class="bridge-row" style="align-items:center;">
            <div>
              <div style="font-weight:700;font-size:13.5px;">自动画质调节</div>
              <div style="font-size:11.5px;color:#94a3b8;">帧率偏低时自动切换到“教室极速”；关闭后保持手动画质</div>
            </div>
            <button id="btn-settings-auto-quality" class="btn btn-sm">自动画质: 开</button>
          </div>
          <div class="bridge-row" style="align-items:center;">
            <div>
              <div style="font-weight:700;font-size:13.5px;">视角</div>
              <div style="font-size:11.5px;color:#94a3b8;">切换第一人称 / 第三人称</div>
            </div>
            <button id="btn-settings-camera" class="btn btn-sm">视角: 3P</button>
          </div>
          <div style="font-weight:800;color:#38bdf8;font-size:13px;margin-top:4px;">游戏与声音</div>
          <div class="bridge-row" style="align-items:center;">
            <div>
              <div style="font-weight:700;font-size:13.5px;">音效</div>
              <div style="font-size:11.5px;color:#94a3b8;">开启或静音所有游戏音效与语音</div>
            </div>
            <button id="btn-settings-mute" class="btn btn-sm">音效: 开</button>
          </div>
          <div class="bridge-row" style="align-items:center;">
            <div>
              <div style="font-weight:700;font-size:13.5px;">应力透视</div>
              <div style="font-size:11.5px;color:#94a3b8;">显示桥梁受力应力颜色</div>
            </div>
            <button id="btn-settings-stress" class="btn btn-sm">应力透视: 关</button>
          </div>
          <div class="bridge-row" style="align-items:center;">
            <div>
              <div style="font-weight:700;font-size:13.5px;">游戏时间</div>
              <div style="font-size:11.5px;color:#94a3b8;">现实 24 分钟 = 游戏 1 天（1 分钟 = 1 小时）；可手动调节或锁定当前时间</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
              <strong id="settings-time-display" style="font-size:18px;color:#fbbf24;min-width:70px;text-align:center;">10:00</strong>
              <button id="btn-settings-time-back" class="btn btn-sm">-1 小时</button>
              <button id="btn-settings-time-forward" class="btn btn-sm">+1 小时</button>
              <button id="btn-settings-time-lock" class="btn btn-sm">时间锁定: 关</button>
            </div>
          </div>
          <div class="bridge-row" style="align-items:center;">
            <div>
              <div style="font-weight:700;font-size:13.5px;">手动设置时间</div>
              <div style="font-size:11.5px;color:#94a3b8;">拖动滑块选择一天中的任意时间，天空与光照会立即变化</div>
            </div>
            <input id="settings-time-slider" type="range" min="0" max="23.75" step="0.25" value="10" style="flex:1;min-width:220px;accent-color:#fbbf24;" />
          </div>
        </div>
        <p style="margin:12px 0 0;font-size:12px;color:#94a3b8;line-height:1.6;">
          设置与游戏时间会随进度自动保存到当前存档位；切换画质后画面会立即生效，关闭自动画质后低帧率不会再自动降低画质。
        </p>
      </div>
    </div>

    <div id="modal-multiplayer" class="modal-backdrop hidden">
      <div class="modal-box" style="width:min(780px,95vw);max-height:88vh;overflow-y:auto;">
        <div class="modal-header">
          <div class="modal-title">局域网联机 [Y]</div>
          <button id="btn-close-multiplayer" class="btn btn-sm">关闭 [ESC]</button>
        </div>
        <div id="mp-status" style="padding:10px 12px;border:1px solid rgba(148,163,184,0.28);border-radius:10px;background:rgba(15,23,42,0.72);font-size:13px;margin-bottom:10px;"></div>
        <div id="mp-server-info" style="font-size:12.5px;color:#94a3b8;line-height:1.7;margin-bottom:10px;"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <input id="mp-name" type="text" maxlength="16" placeholder="玩家昵称" style="min-width:150px;padding:7px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.85);color:#e2e8f0;font-size:12.5px;" />
          <button id="btn-mp-create" class="btn btn-emerald btn-sm">创建房间</button>
          <input id="mp-room-code" type="text" maxlength="8" placeholder="房间码" style="width:100px;padding:7px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.85);color:#e2e8f0;font-size:12.5px;" />
          <button id="btn-mp-join" class="btn btn-primary btn-sm">加入房间</button>
          <button id="btn-mp-refresh" class="btn btn-amber btn-sm">刷新房间列表</button>
          <button id="btn-mp-leave" class="btn btn-danger btn-sm">离开房间</button>
        </div>
        <div id="mp-room" style="margin-top:12px;"></div>
        <div id="mp-rooms" style="margin-top:12px;"></div>
        <p style="margin:12px 0 0;font-size:12px;color:#94a3b8;line-height:1.6;">
          联机第一版：玩家可以看到彼此的位置、朝向、动作、跳跃、上下车和驾驶的车辆；NPC、交通车、任务与战斗暂时由各玩家本地独立运行。
          房主电脑需要保持服务器运行；房主浏览器退出时房主身份会转交给剩余玩家，所有玩家离开后房间关闭。
        </p>
      </div>
    </div>
  `;

  el('btn-start-free').onclick = () => callbacks.onStart();
  el('btn-reset-save').onclick = () => callbacks.onResetSave();
  el('btn-clear-stars').onclick = () => callbacks.onClearWanted();
  el('btn-open-missions').onclick = () => openMissionsModal();
  el('btn-open-modes').onclick = () => openModesModal();
  el('btn-open-map').onclick = () => openMapModal();
  el('btn-open-codex').onclick = () => openCodexModal();
  el('btn-open-save').onclick = () => openSaveModal();
  el('btn-open-settings').onclick = () => openSettingsModal();
  el('btn-open-multiplayer').onclick = () => openMultiplayerModal();
  el('settings-quality-group').querySelectorAll('[data-quality]').forEach((btn) => {
    btn.onclick = () => callbacks.onSetQuality(Number(btn.getAttribute('data-quality')));
  });
  el('btn-settings-auto-quality').onclick = () => callbacks.onToggleAutoQuality();
  el('btn-settings-camera').onclick = () => callbacks.onCycleCamera();
  el('btn-settings-mute').onclick = () => callbacks.onToggleMute();
  el('btn-settings-stress').onclick = () => callbacks.onToggleStress();
  el('btn-settings-time-back').onclick = () => callbacks.onAdjustTime(-1);
  el('btn-settings-time-forward').onclick = () => callbacks.onAdjustTime(1);
  el('btn-settings-time-lock').onclick = () => callbacks.onToggleTimeLock();
  el('settings-time-slider').oninput = (e) => callbacks.onSetTime(Number(e.target.value), true);
  el('btn-mis-abort').onclick = () => callbacks.onAbortMission();
  el('btn-summon-car').onclick = () => { callbacks.onSummonVehicle('gt_supercar'); closeAllModals(); };
  el('btn-summon-heli').onclick = () => { callbacks.onSummonVehicle('helicopter'); closeAllModals(); };
  el('btn-close-missions').onclick = () => closeAllModals();
  el('btn-close-map').onclick = () => closeAllModals();
  el('btn-close-codex').onclick = () => closeAllModals();
  el('btn-close-modes').onclick = () => closeAllModals();
  el('btn-close-shop').onclick = () => closeAllModals();
  el('btn-close-save').onclick = () => closeAllModals();
  el('btn-close-settings').onclick = () => closeAllModals();
  el('btn-close-multiplayer').onclick = () => closeAllModals();
  el('btn-mp-create').onclick = () => callbacks.onMpCreateRoom(el('mp-name').value);
  el('btn-mp-join').onclick = () => callbacks.onMpJoinRoom(el('mp-room-code').value, el('mp-name').value);
  el('btn-mp-refresh').onclick = () => callbacks.onMpRefreshRooms();
  el('btn-mp-leave').onclick = () => callbacks.onMpLeaveRoom();
  el('mp-name').onchange = () => callbacks.onMpSetName(el('mp-name').value);
  const sendChatFromInput = () => {
    const input = el('mp-chat-input');
    const text = input.value.trim();
    if (text) callbacks.onMpSendChat(text);
    input.value = '';
    input.blur();
  };
  el('btn-mp-chat-send').onclick = sendChatFromInput;
  el('mp-chat-input').addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); sendChatFromInput(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.target.value = ''; e.target.blur(); }
  });
  el('btn-save-now').onclick = () => { if (callbacks.onSaveGame()) renderSaveModal(); };
  el('btn-new-save').onclick = () => {
    const input = el('new-save-name');
    const id = callbacks.onCreateSaveSlot(input ? input.value : '');
    if (id) {
      if (input) input.value = '';
      renderSaveModal();
    }
  };
  el('btn-reset-save-hud').onclick = () => {
    if (window.confirm('确定清空所有存档并重置当前进度吗？此操作不可撤销。')) {
      callbacks.onResetSave();
      renderSaveModal();
    }
  };
  el('btn-export-save').onclick = () => {
    const text = callbacks.onExportSave();
    if (text) {
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `桥境存档_${stamp}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`存档文件已生成：${a.download}`);
      renderSaveModal();
    }
  };
  el('btn-import-save').onclick = () => el('save-file-input').click();
  el('save-file-input').onchange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const importName = file.name.replace(/\.json$/i, '').replace(/^桥境存档[_-]?/, '') || '';
    const reader = new FileReader();
    reader.onload = () => { if (callbacks.onImportSave(String(reader.result), importName)) renderSaveModal(); };
    reader.onerror = () => showToast('读取存档文件失败', 'rgba(239,68,68,0.94)');
    reader.readAsText(file);
    e.target.value = '';
  };
  el('btn-race-stop').onclick = () => callbacks.onToggleRace(false);
  el('btn-tour-exit').onclick = () => callbacks.onExitTour();
  el('btn-tour-stress').onclick = () => callbacks.onToggleStress();
  el('btn-tour-voice').onclick = () => callbacks.onSpeakCurrentTour();
  el('btn-tour-bascule').onclick = () => callbacks.onToggleBascule();
  el('btn-tour-next').onclick = () => callbacks.onNextTourShot();

  let activeModal = null, toastTimer = null, comboTimer = null;

  const showToast = (msg, bgColor = 'rgba(16, 185, 129, 0.94)') => {
    const t = el('hud-toast'); t.textContent = msg; t.style.background = bgColor; t.style.color = '#052e16';
    t.classList.remove('hidden'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
  };

  const showCombo = (combo, killName) => {
    const c = el('hud-combo');
    c.textContent = combo >= 2 ? `⚔️ ${combo} 连斩！击杀 ${killName}` : `⚔️ 击杀 ${killName}`;
    c.classList.remove('hidden'); clearTimeout(comboTimer);
    comboTimer = setTimeout(() => c.classList.add('hidden'), 2600);
  };

  const closeAllModals = () => {
    ['modal-missions', 'modal-map', 'modal-codex', 'modal-modes', 'modal-shop', 'modal-save', 'modal-settings', 'modal-multiplayer'].forEach((id) => el(id).classList.add('hidden'));
    activeModal = null;
    if (callbacks.onModalChange) callbacks.onModalChange(false);
  };

  const escapeHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeFileName = (s) => String(s == null ? '存档' : s).replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || '存档';
  const formatSaveTime = (iso) => {
    if (!iso) return '尚未保存';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? String(iso) : d.toLocaleString();
  };
  const downloadSaveText = (text, filename) => {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`存档文件已生成：${filename}`);
  };

  const renderSaveModal = () => {
    const info = callbacks.onGetSaveInfo ? callbacks.onGetSaveInfo() : null;
    const box = el('save-modal-info');
    const slotBox = el('save-slot-list');
    if (!box) return;
    if (!info) {
      box.innerHTML = '';
      if (slotBox) slotBox.innerHTML = '';
      return;
    }
    const race = info.bestRaceTime ? `${Number(info.bestRaceTime).toFixed(1)} s` : '未完赛';
    const stat = (label, value, color = '#e2e8f0') => `<div style="background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.22);border-radius:10px;padding:8px 10px;"><div style="font-size:11px;color:#94a3b8;">${label}</div><div style="font-size:14px;font-weight:800;color:${color};">${value}</div></div>`;
    box.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;">
        ${stat('当前存档位', info.activeSlotName ? `【${escapeHtml(info.activeSlotName)}】` : '（尚未保存）', '#34d399')}
        ${stat('上次写入', formatSaveTime(info.savedAt))}
        ${stat('现金', `$${Number(info.cash).toLocaleString()}`, '#fbbf24')}
        ${stat('生命 / 护甲', `${Math.round(info.hp)} / ${Math.round(info.armor)}`, '#34d399')}
        ${stat('通缉星级', '★'.repeat(info.wantedStars) + '☆'.repeat(5 - info.wantedStars), '#f43f5e')}
        ${stat('武器 / 房产', `${info.ownedWeapons} 件 / ${info.ownedProperties} 处`, '#38bdf8')}
        ${stat('任务 / 竞速纪录', `${info.completedMissions}/${info.totalMissions} · ${race}`, '#c084fc')}
        ${stat('当前位置 / 载具', `X ${Number(info.pos.x).toFixed(0)} · Z ${Number(info.pos.z).toFixed(0)} / ${escapeHtml(info.mode)}`)}
      </div>
    `;
    if (!slotBox) return;
    const slotData = callbacks.onGetSaveSlots ? callbacks.onGetSaveSlots() : null;
    const slots = slotData && Array.isArray(slotData.slots) ? slotData.slots : [];
    if (!slots.length) {
      slotBox.innerHTML = '<div style="padding:10px 12px;border:1px dashed rgba(148,163,184,0.3);border-radius:10px;color:#94a3b8;font-size:13px;">还没有存档位，点击上方“新建存档并写入”创建第一个存档。</div>';
      return;
    }
    slotBox.innerHTML = slots.map((slot) => `
      <div class="bridge-row" style="align-items:center;${slot.isActive ? 'border-color:rgba(52,211,153,0.55);' : ''}">
        <div>
          <div><strong style="font-size:14px;color:${slot.isActive ? '#34d399' : '#fbbf24'};">${escapeHtml(slot.name)}</strong>${slot.isActive ? ' <span style="font-size:11px;color:#34d399;margin-left:6px;">当前 / 自动保存目标</span>' : ''}</div>
          <div style="font-size:12px;color:#94a3b8;margin-top:3px;">更新：${formatSaveTime(slot.savedAt)} · 现金 $${Number(slot.cash).toLocaleString()}</div>
          <div style="font-size:12px;color:#94a3b8;">位置 X ${Number(slot.x).toFixed(0)} · Z ${Number(slot.z).toFixed(0)} · 任务 ${slot.completedMissions}/${slot.totalMissions} · 生命/护甲 ${Math.round(slot.hp)}/${Math.round(slot.armor)}${slot.vehicle ? ` · 载具 ${escapeHtml(slot.vehicle)}` : ''}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-emerald btn-sm" data-save-write="${slot.id}">写入此存档</button>
          <button class="btn btn-primary btn-sm" data-save-load="${slot.id}">读取</button>
          <button class="btn btn-amber btn-sm" data-save-export="${slot.id}">导出</button>
          <button class="btn btn-danger btn-sm" data-save-delete="${slot.id}">删除</button>
        </div>
      </div>
    `).join('');
    slotBox.querySelectorAll('[data-save-write]').forEach((btn) => {
      btn.onclick = () => { if (callbacks.onSaveToSlot(btn.getAttribute('data-save-write'))) renderSaveModal(); };
    });
    slotBox.querySelectorAll('[data-save-load]').forEach((btn) => {
      btn.onclick = () => { if (callbacks.onLoadSlot(btn.getAttribute('data-save-load'))) renderSaveModal(); };
    });
    slotBox.querySelectorAll('[data-save-export]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-save-export');
        const slot = slots.find((s) => s.id === id);
        const text = callbacks.onExportSave(id);
        if (text) {
          const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
          downloadSaveText(text, `桥境存档_${safeFileName(slot ? slot.name : 'slot')}_${stamp}.json`);
        }
      };
    });
    slotBox.querySelectorAll('[data-save-delete]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-save-delete');
        const slot = slots.find((s) => s.id === id);
        if (window.confirm(`确定删除存档【${slot ? slot.name : ''}】吗？此操作不可撤销。`)) {
          if (callbacks.onDeleteSaveSlot(id)) renderSaveModal();
        }
      };
    });
  };

  const openSaveModal = () => {
    closeAllModals();
    activeModal = 'save';
    el('modal-save').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
    renderSaveModal();
  };

  const openSettingsModal = () => {
    closeAllModals();
    activeModal = 'settings';
    el('modal-settings').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
  };

  const renderMultiplayerModal = () => {
    const state = callbacks.onMpGetState ? callbacks.onMpGetState() : null;
    const statusEl = el('mp-status'), infoEl = el('mp-server-info');
    if (!statusEl) return;
    if (!state) {
      statusEl.textContent = '联机模块尚未初始化';
      return;
    }
    let statusText = '未连接';
    let statusColor = '#94a3b8';
    if (!state.supported) {
      statusText = '当前页面不是通过局域网服务器打开的，无法联机。请运行“启动局域网服务器.bat”，打开控制台显示的地址进入游戏。';
      statusColor = '#fbbf24';
    } else if (state.connecting) {
      statusText = '正在连接局域网服务器...';
      statusColor = '#38bdf8';
    } else if (state.connected) {
      statusText = state.room ? `已连接并加入房间【${state.room.name}】` : '已连接局域网服务器';
      statusColor = '#34d399';
    } else if (state.error) {
      statusText = state.error;
      statusColor = '#f87171';
    }
    statusEl.innerHTML = `<span style="font-weight:800;color:${statusColor};">${escapeHtml(statusText)}</span>${state.error && state.connected ? `<span style="color:#f87171;margin-left:8px;">${escapeHtml(state.error)}</span>` : ''}`;

    if (!state.supported) {
      infoEl.innerHTML = '提示：先运行游戏目录下的 <strong>启动局域网服务器.bat</strong>，然后让房主和其他玩家都用浏览器打开控制台里显示的 <code>http://房主IP:8787</code> 地址。';
    } else if (state.serverUrls && state.serverUrls.length) {
      infoEl.innerHTML = '其他玩家用浏览器打开：' + state.serverUrls.map((u) => `<code>${escapeHtml(u)}</code>`).join(' 或 ') + '<br>同一个服务器的玩家按 <kbd>Y</kbd> 打开此面板即可创建或加入房间。';
    } else {
      infoEl.textContent = '正在获取局域网服务器地址...';
    }

    const nameInput = el('mp-name');
    if (document.activeElement !== nameInput) nameInput.value = state.name || '';
    el('btn-mp-create').disabled = !state.connected;
    el('btn-mp-join').disabled = !state.connected;
    el('btn-mp-refresh').disabled = !state.connected;
    el('btn-mp-leave').disabled = !state.room;

    const roomEl = el('mp-room');
    if (state.room) {
      const players = (state.room.players || []).map((p) => `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px;"><span>${escapeHtml(p.name)}${p.isSelf ? '（你）' : ''}</span><span style="color:${p.isHost ? '#fbbf24' : '#94a3b8'};">${p.isHost ? '★ 房主' : '玩家'}</span></div>`).join('');
      roomEl.innerHTML = `
        <div style="padding:12px;border:1px solid rgba(52,211,153,0.45);border-radius:10px;background:rgba(15,23,42,0.72);">
          <div style="font-weight:800;color:#34d399;margin-bottom:6px;">当前房间：${escapeHtml(state.room.name)} <span style="color:#fbbf24;">房间码 ${escapeHtml(state.room.code)}</span></div>
          <div style="font-size:12.5px;color:#cbd5e1;margin-bottom:6px;">${players}</div>
          ${state.inviteUrl ? `<div style="font-size:12px;color:#94a3b8;word-break:break-all;">邀请链接：<code>${escapeHtml(state.inviteUrl)}</code></div>` : ''}
        </div>
      `;
    } else {
      roomEl.innerHTML = '<div style="padding:10px 12px;border:1px dashed rgba(148,163,184,0.3);border-radius:10px;color:#94a3b8;font-size:13px;">尚未加入房间。可以点击“创建房间”当房主，或输入房间码/点击下方列表加入。</div>';
    }

    const listEl = el('mp-rooms');
    if (!state.connected || state.room) {
      listEl.innerHTML = state.room ? '' : '<div style="font-size:12px;color:#64748b;">连接服务器后可以获取房间列表。</div>';
      return;
    }
    const rooms = Array.isArray(state.rooms) ? state.rooms : [];
    if (!rooms.length) {
      listEl.innerHTML = '<div style="padding:10px 12px;border:1px dashed rgba(148,163,184,0.3);border-radius:10px;color:#94a3b8;font-size:13px;">当前没有局域网房间，点击“创建房间”成为房主。</div>';
      return;
    }
    listEl.innerHTML = '<div style="font-weight:800;color:#38bdf8;font-size:13px;margin-bottom:6px;">局域网房间列表</div>' + rooms.map((r) => `
      <div class="bridge-row" style="align-items:center;">
        <div>
          <div style="font-weight:800;color:#fbbf24;font-size:13.5px;">${escapeHtml(r.name)} <span style="color:#94a3b8;font-weight:400;">房间码 ${escapeHtml(r.code)}</span></div>
          <div style="font-size:12px;color:#94a3b8;">房主：${escapeHtml(r.hostName || '未知')} · ${Number(r.count) || 0}/${Number(r.maxPlayers) || 8} 人</div>
        </div>
        <button class="btn btn-emerald btn-sm" data-mp-join-code="${escapeHtml(r.code)}">加入此房间</button>
      </div>
    `).join('');
    listEl.querySelectorAll('[data-mp-join-code]').forEach((btn) => {
      btn.onclick = () => callbacks.onMpJoinRoom(btn.getAttribute('data-mp-join-code'), el('mp-name').value);
    });
  };

  const openMultiplayerModal = () => {
    closeAllModals();
    activeModal = 'multiplayer';
    el('modal-multiplayer').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
    if (callbacks.onMpOpen) callbacks.onMpOpen();
    renderMultiplayerModal();
  };

  const refreshMultiplayerModal = () => { if (activeModal === 'multiplayer') renderMultiplayerModal(); };

  const updateMultiplayerChat = (messages, active) => {
    const panel = el('mp-chat-panel');
    if (!panel) return;
    panel.classList.toggle('hidden', !active);
    const box = el('mp-chat-messages');
    if (!active) { box.innerHTML = ''; return; }
    const state = callbacks.onMpGetState ? callbacks.onMpGetState() : null;
    const selfId = state ? state.selfId : null;
    const rows = Array.isArray(messages) ? messages : [];
    box.innerHTML = rows.map((m) => `<div class="mp-chat-line ${m.id === selfId ? 'mp-chat-self' : ''}"><span class="mp-chat-name">${escapeHtml(m.name || '玩家')}：</span>${escapeHtml(m.text || '')}</div>`).join('');
    box.scrollTop = box.scrollHeight;
  };
  const focusChatInput = () => {
    const input = el('mp-chat-input');
    if (input) input.focus();
  };
  const isChatInputFocused = () => !!document.activeElement && document.activeElement.id === 'mp-chat-input';

  const openMissionsModal = () => {
    closeAllModals(); activeModal = 'missions'; el('modal-missions').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
    const prog = callbacks.getProgress();
    const list = el('missions-list');
    list.innerHTML = STORY_MISSIONS.map((m) => {
      const done = !!(prog.completedMissions && prog.completedMissions[m.id]);
      return `
        <div class="bridge-row">
          <div>
            <div style="font-weight:800;font-size:15px;color:${done ? '#34d399' : '#fbbf24'};">${m.chapter} ${done ? '✓ 已通关' : `(赏金 $${m.reward.toLocaleString()})`}</div>
            <div style="font-size:12.5px;color:#cbd5e1;margin-top:3px;">${m.desc}</div>
          </div>
          <button class="btn btn-purple btn-sm" data-mis="${m.id}">接取行动</button>
        </div>
      `;
    }).join('') + `
      <div class="bridge-row" style="border-color:#f43f5e;">
        <div>
          <div style="font-weight:800;font-size:15px;color:#f43f5e;">限时模式：60 秒街头无双狂暴挑战</div>
          <div style="font-size:12.5px;color:#cbd5e1;margin-top:3px;">拔出太刀或重武器在 60 秒内尽可能斩杀更多目标，每连斩一次奖励翻倍！</div>
        </div>
        <button id="btn-start-rampage" class="btn btn-danger btn-sm">立即开斩</button>
      </div>
    `;
    list.querySelectorAll('[data-mis]').forEach((b) => {
      b.onclick = () => { closeAllModals(); callbacks.onStartMission(b.getAttribute('data-mis')); };
    });
    el('btn-start-rampage').onclick = () => { closeAllModals(); callbacks.onStartRampage(); };
  };

  const openMapModal = () => {
    closeAllModals(); activeModal = 'map'; el('modal-map').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
    const playerPos = callbacks.getPlayerPos(), progress = callbacks.getProgress();
    const canvas = el('worldmap-canvas'), ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    const toPx = (wx, wz) => [((wx + 1050) / 2100) * W, ((wz + 1050) / 2100) * H];
    ctx.fillStyle = '#08273e'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#254a37';
    for (const r of LAND_RECTS) { const [x0, y0] = toPx(r.xMin, r.zMin), [x1, y1] = toPx(r.xMax, r.zMax); ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 4;
    for (const seg of ROAD_SEGMENTS) {
      const [x0, y0] = seg.axis === 'z' ? toPx(seg.coord, seg.min) : toPx(seg.min, seg.coord);
      const [x1, y1] = seg.axis === 'z' ? toPx(seg.coord, seg.max) : toPx(seg.max, seg.coord);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    for (const b of BRIDGE_DEFS) {
      const [x0, y0] = b.axis === 'z' ? toPx(b.coord, b.spanStart) : toPx(b.spanStart, b.coord);
      const [x1, y1] = b.axis === 'z' ? toPx(b.coord, b.spanEnd) : toPx(b.spanEnd, b.coord);
      ctx.strokeStyle = b.color; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11px sans-serif'; ctx.fillText(b.id, (x0 + x1) * 0.5 + 5, (y0 + y1) * 0.5 + 4);
    }
    const [ux, uy] = toPx(playerPos.x, playerPos.z);
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(ux, uy, 7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

    const list = el('map-list');
    list.innerHTML = '<div style="font-weight:800;color:#fbbf24;margin-bottom:4px;">可进入室内建筑 & 房产</div>';
    for (const pr of PROPERTIES_DATA) {
      const owned = !!progress.ownedProperties[pr.id];
      const row = document.createElement('div'); row.className = 'bridge-row';
      row.innerHTML = `<div><div style="font-weight:700;font-size:13px;color:${owned ? '#34d399' : '#fbbf24'};">${pr.name}</div><div style="font-size:11.5px;color:#94a3b8;">${pr.desc}</div></div><button class="btn btn-emerald btn-sm">前往</button>`;
      row.querySelector('button').onclick = () => { callbacks.onTeleportPos(pr.tpPos[0], pr.tpPos[2], pr.tpYaw); closeAllModals(); };
      list.appendChild(row);
    }
    const hdr = document.createElement('div'); hdr.style.cssText = 'font-weight:800;color:#38bdf8;margin:8px 0 4px;'; hdr.textContent = '十大经典桥梁 & 3D 实景导览'; list.appendChild(hdr);
    for (const b of BRIDGE_DEFS) {
      const row = document.createElement('div'); row.className = 'bridge-row';
      row.innerHTML = `<div><div style="font-weight:700;font-size:13px;color:${b.color};">${b.id} · ${b.name}</div><div style="font-size:11.5px;color:#94a3b8;">${b.type} | ${b.spanText}</div></div><div style="display:flex;gap:6px;"><button class="btn btn-primary btn-sm" data-tp="${b.id}">传送</button><button class="btn btn-amber btn-sm" data-tour="${b.id}">3D讲解</button></div>`;
      row.querySelector('[data-tp]').onclick = () => { callbacks.onTeleportBridge(b.id); closeAllModals(); };
      row.querySelector('[data-tour]').onclick = () => { closeAllModals(); callbacks.onStartBridgeTour(b.id); };
      list.appendChild(row);
    }
  };

  const drawBridgeSchematic = (canvas, id) => {
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height, yDeck = h - 42;
    ctx.fillStyle = '#09182b'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0d4f73'; ctx.fillRect(0, h - 20, w, 20);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(12, yDeck); ctx.lineTo(w - 12, yDeck); ctx.stroke();
    if (id === 'B7' || id === 'B8') {
      ctx.fillStyle = id === 'B8' ? '#ea580c' : '#e2e8f0';
      ctx.fillRect(w * 0.28 - 3, 12, 6, h - 22); ctx.fillRect(w * 0.72 - 3, 12, 6, h - 22);
    } else if (id === 'B3' || id === 'B4') {
      ctx.strokeStyle = id === 'B3' ? '#fb923c' : '#2563eb'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(35, yDeck); ctx.quadraticCurveTo(w * 0.5, 12, w - 35, yDeck); ctx.stroke();
    } else if (id === 'B5') {
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.strokeRect(30, yDeck - 26, w - 60, 26);
    }
  };

  const openCodexModal = () => {
    closeAllModals(); activeModal = 'codex'; el('modal-codex').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
    const grid = el('codex-grid'); grid.innerHTML = '';
    for (const b of BRIDGE_DEFS) {
      const lore = BRIDGE_LORE.find((l) => l.id === b.id);
      const card = document.createElement('div'); card.className = 'codex-card';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;"><strong style="color:${b.color};font-size:14.5px;">${b.id} · ${b.name}</strong><span style="font-size:11px;color:#cbd5e1;">${b.type}</span></div>
        <canvas class="codex-canvas" width="280" height="105"></canvas>
        <div style="font-size:12px;color:#7dd3fc;">跨径布置：${b.spanText}</div>
        <div style="font-size:12px;color:#cbd5e1;"><strong>典例：</strong>${lore.benchmark}</div>
        <div style="font-size:12px;color:#94a3b8;"><strong>传力：</strong>${lore.forcePath}</div>
        <div style="font-size:12px;color:#fbbf24;"><strong>解读：</strong>${lore.highlight}</div>
        <div style="display:flex;gap:8px;margin-top:auto;"><button class="btn btn-amber btn-sm" style="flex:1;" data-tour="${b.id}">开启 3D 环绕讲解</button><button class="btn btn-primary btn-sm" style="flex:1;" data-tp="${b.id}">传送上桥</button></div>
      `;
      drawBridgeSchematic(card.querySelector('canvas'), b.id);
      card.querySelector('[data-tour]').onclick = () => { closeAllModals(); callbacks.onStartBridgeTour(b.id); };
      card.querySelector('[data-tp]').onclick = () => { callbacks.onTeleportBridge(b.id); closeAllModals(); };
      grid.appendChild(card);
    }
  };

  const openModesModal = () => {
    closeAllModals(); activeModal = 'modes'; el('modal-modes').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
    const progress = callbacks.getProgress();
    const bestRace = progress.bestRaceTime ? `${progress.bestRaceTime.toFixed(1)} s` : '未完赛';
    el('modes-body').innerHTML = `
      <div class="mode-grid">
        <div class="mode-card"><strong style="color:#c084fc;font-size:15px;">1. 5 章 GTA 剧情行动契约</strong><p style="font-size:12.5px;color:#cbd5e1;margin:0;">南港夺法拉利、B10飞跃、武装直升机空袭、105m索塔狙击跳伞、五星大突围！</p><button id="gm-mis" class="btn btn-purple btn-sm" style="margin-top:auto;">打开剧情任务面板 [J]</button></div>
        <div class="mode-card"><strong style="color:#f43f5e;font-size:15px;">2. 60 秒街头无双斩杀挑战</strong><p style="font-size:12.5px;color:#cbd5e1;margin:0;">拔出 [1] 龙牙高频太刀 + [Q] 疾风居合突进斩，全街区 NPC 斩杀爆现金！</p><button id="gm-ramp" class="btn btn-danger btn-sm" style="margin-top:auto;">立即开启街头无双</button></div>
        <div class="mode-card"><strong style="color:#34d399;font-size:15px;">3. 十桥法拉利 AI 争霸赛 (${bestRace})</strong><p style="font-size:12.5px;color:#cbd5e1;margin:0;">与 3 台 AI 法拉利同台竞速，氮气喷射冲过 12 座跨桥光环！</p><button id="gm-race" class="btn btn-emerald btn-sm" style="margin-top:auto;">法拉利起点发车</button></div>
        <div class="mode-card"><strong style="color:#fbbf24;font-size:15px;">4. 可进入海景别墅与枪店/车行</strong><p style="font-size:12.5px;color:#cbd5e1;margin:0;">购买豪华海景双层别墅上二楼换装，或去枪店打靶、车行给法拉利换漆。</p><button id="gm-villa" class="btn btn-amber btn-sm" style="margin-top:auto;">前往海景别墅门口</button></div>
        <div class="mode-card"><strong style="color:#38bdf8;font-size:15px;">5. 武装直升机 & 高空跳伞</strong><p style="font-size:12.5px;color:#cbd5e1;margin:0;">左键 30mm 机炮 + 右键追踪导弹，飞上 105m 大桥塔顶按 F 跳机开伞！</p><button id="gm-heli" class="btn btn-primary btn-sm" style="margin-top:auto;">驾驶阿帕奇直升机</button></div>
        <div class="mode-card"><strong style="color:#7dd3fc;font-size:15px;">6. 十大桥梁 3D 环绕讲解</strong><p style="font-size:12.5px;color:#cbd5e1;margin:0;">纯粹 3D 镜头讲解与应力透视，无任何答题或做实验负担。</p><button id="gm-codex" class="btn btn-sm" style="margin-top:auto;">打开桥梁图鉴 [B]</button></div>
      </div>
    `;
    el('gm-mis').onclick = () => openMissionsModal();
    el('gm-ramp').onclick = () => { closeAllModals(); callbacks.onStartRampage(); };
    el('gm-race').onclick = () => { closeAllModals(); callbacks.onToggleRace(true); };
    el('gm-villa').onclick = () => { callbacks.onTeleportPos(-60, 275, Math.PI * 0.5); closeAllModals(); };
    el('gm-heli').onclick = () => { callbacks.onEnterVehicleType('helicopter'); closeAllModals(); };
    el('gm-codex').onclick = () => openCodexModal();
  };

  const openShopModal = (kind, zoneData = null) => {
    closeAllModals(); activeModal = 'shop'; el('modal-shop').classList.remove('hidden');
    if (callbacks.onModalChange) callbacks.onModalChange(true);
    const progress = callbacks.getProgress(), body = el('shop-body');

    if (kind === 'property') {
      const prop = PROPERTIES_DATA.find((p) => p.id === zoneData.propId), owned = !!progress.ownedProperties[prop.id];
      el('shop-title').textContent = `不动产交易中心 · ${prop.name}`;
      body.innerHTML = `<p style="font-size:14px;color:#cbd5e1;">${prop.desc}</p><div style="padding:12px;border-radius:10px;background:rgba(30,41,59,0.8);margin:12px 0;"><div>售价：<strong style="color:#fbbf24;">$${prop.price.toLocaleString()}</strong> | 租金：<strong style="color:#4ade80;">+$${prop.rentPerMin}/分</strong></div><div>状态：<strong style="color:${owned ? '#34d399' : '#f8fafc'};">${owned ? '✓ 已购入，欢迎推门进入使用！' : '待售'}</strong></div></div>${owned ? '' : `<button id="btn-buy-prop" class="btn btn-emerald" style="width:100%;">立即付款 $${prop.price.toLocaleString()} 买下</button>`}`;
      if (!owned) el('btn-buy-prop').onclick = () => { if (callbacks.onBuyProperty(prop.id)) openShopModal('property', zoneData); };
    } else if (kind === 'armoryShop') {
      el('shop-title').textContent = '武装国度战术枪店 · 7 大热兵器与太刀';
      body.innerHTML = `<p style="font-size:13px;color:#94a3b8;margin-top:0;">现金：<strong style="color:#4ade80;">$${progress.cash.toLocaleString()}</strong></p><div class="bridge-list">${WEAPONS_DATA.map((w) => {
        const owned = !!progress.ownedWeapons[w.id];
        return `<div class="bridge-row"><div><strong style="color:${w.color};">[${w.slot}] ${w.name}</strong><div style="font-size:12px;color:#94a3b8;">威力 ${w.damage} | 射程 ${w.range}m</div></div><button class="btn ${owned ? 'btn-primary' : 'btn-amber'} btn-sm" data-w="${w.id}">${owned ? '立即装备' : `购买 $${w.price.toLocaleString()}`}</button></div>`;
      }).join('')}</div>`;
      body.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { callbacks.onBuyOrEquipWeapon(b.getAttribute('data-w')); openShopModal('armoryShop'); }; });
    } else if (kind === 'carMod') {
      el('shop-title').textContent = '极速改装车行 · 法拉利改色 / 氮气 / 消星';
      const colors = [{ n: '法拉利红', h: 0xdc2626 }, { n: '迈阿密蓝', h: 0x0ea5e9 }, { n: '鎏金', h: 0xf59e0b }, { n: '暗夜黑', h: 0x111827 }, { n: '荧光绿', h: 0x10b981 }, { n: '珍珠白', h: 0xf8fafc }];
      body.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">${colors.map((c) => `<button class="btn btn-sm" data-col="${c.h}">喷涂 ${c.n} ($500 & 消星)</button>`).join('')}</div><button id="btn-mod-nitro" class="btn btn-amber" style="width:100%;">安装双涡轮氮气增压 ($2,500 · 极速提升 55%)</button>`;
      body.querySelectorAll('[data-col]').forEach((b) => { b.onclick = () => callbacks.onGaragePaint(parseInt(b.getAttribute('data-col'), 10)); });
      el('btn-mod-nitro').onclick = () => callbacks.onGarageNitro();
    } else if (kind === 'wardrobe') {
      el('shop-title').textContent = '私人海景别墅 · 特战衣帽间';
      body.innerHTML = `<div class="bridge-list">${OUTFITS_DATA.map((o) => `<div class="bridge-row"><strong>${o.name}</strong><button class="btn btn-primary btn-sm" data-out="${o.id}">换装</button></div>`).join('')}</div>`;
      body.querySelectorAll('[data-out]').forEach((b) => { b.onclick = () => { callbacks.onChangeOutfit(b.getAttribute('data-out')); closeAllModals(); }; });
    }
  };

  const showTourOverlay = (bridge, lore, shotIdx) => {
    const ov = el('tour-overlay');
    if (!bridge || !lore) { ov.classList.add('hidden'); return; }
    ov.classList.remove('hidden');
    const shot = lore.shots[shotIdx];
    el('tour-bridge-name').textContent = `${bridge.id} · ${bridge.name}`;
    el('tour-shot-title').textContent = `[机位 ${shotIdx + 1}/${lore.shots.length}] ${shot.title}`;
    el('tour-text').textContent = `${shot.text} 【传力】${lore.forcePath}`;
    el('btn-tour-bascule').classList.toggle('hidden', bridge.id !== 'B10');
    const pills = el('tour-shot-pills');
    pills.innerHTML = lore.shots.map((_, i) => `<button class="btn btn-sm ${i === shotIdx ? 'btn-amber' : ''}" data-shot="${i}">${i + 1}</button>`).join('');
    pills.querySelectorAll('[data-shot]').forEach((b) => { b.onclick = () => callbacks.onSelectTourShot(parseInt(b.getAttribute('data-shot'), 10)); });
  };

  const updateHUD = (state) => {
    el('hud-cash').textContent = `$${state.cash.toLocaleString()}`;
    el('hud-kills').textContent = `斩杀: ${state.kills}`;
    el('bar-hp').style.width = `${Math.max(0, state.hp)}%`;
    el('bar-arm').style.width = `${Math.max(0, state.armor)}%`;
    el('hud-stars').textContent = '★'.repeat(state.wantedStars) + '☆'.repeat(5 - state.wantedStars);
    el('hud-stars').style.color = state.wantedStars > 0 ? '#f43f5e' : '#64748b';
    const wObj = WEAPONS_DATA.find((w) => w.id === state.activeWeaponId) || WEAPONS_DATA[0];
    el('hud-weapon').textContent = `[${wObj.slot}] ${wObj.name} ${state.dashCd > 0 ? `(Q:${state.dashCd.toFixed(1)}s)` : '(Q居合就绪)'}`;
    el('sniper-scope').classList.toggle('hidden', !state.isSniperScoped);
    el('crosshair').classList.toggle('hidden', !state.showCrosshair || state.isSniperScoped);

    el('hud-fps').textContent = `${state.fps} FPS`;
    el('hud-loc-title').textContent = state.locationTitle;
    el('hud-loc-sub').textContent = state.locationSub;
    el('hud-mode-label').textContent = state.modeLabel;
    el('hud-speed').innerHTML = `${Math.round(state.speedKmh)} <span style="font-size:13px;color:#cbd5e1;">km/h</span>`;
    el('hud-coords').textContent = `X: ${state.coords.x.toFixed(0)} · Y: ${state.coords.y.toFixed(1)} · Z: ${state.coords.z.toFixed(0)}`;
    el('settings-quality-group').querySelectorAll('[data-quality]').forEach((btn) => {
      btn.classList.toggle('btn-primary', Number(btn.getAttribute('data-quality')) === state.qualityIdx);
    });
    el('btn-settings-auto-quality').textContent = `自动画质: ${state.autoQuality ? '开' : '关'}`;
    el('btn-settings-auto-quality').classList.toggle('btn-emerald', !!state.autoQuality);
    el('btn-settings-camera').textContent = `视角: ${state.cameraMode || '3P'}`;
    el('btn-settings-mute').textContent = `音效: ${state.muted ? '关' : '开'}`;
    el('btn-settings-mute').classList.toggle('btn-emerald', !state.muted);
    el('btn-settings-stress').textContent = `应力透视: ${state.stressActive ? '开' : '关'}`;
    el('btn-settings-stress').classList.toggle('btn-emerald', !!state.stressActive);
    const wh = ((Number(state.worldHours) % 24) + 24) % 24;
    const timeHh = Math.floor(wh), timeMm = Math.floor((wh - timeHh) * 60);
    el('settings-time-display').textContent = `${String(timeHh).padStart(2, '0')}:${String(timeMm).padStart(2, '0')}`;
    const timeSlider = el('settings-time-slider');
    if (document.activeElement !== timeSlider) timeSlider.value = String(wh);
    el('btn-settings-time-lock').textContent = `时间锁定: ${state.timeLocked ? '开' : '关'}`;
    el('btn-settings-time-lock').classList.toggle('btn-emerald', !!state.timeLocked);

    const pr = el('hud-prompt');
    if (state.promptText) { pr.textContent = state.promptText; pr.classList.remove('hidden'); } else pr.classList.add('hidden');

    const mh = el('hud-mission');
    if (state.missionHud) {
      mh.classList.remove('hidden');
      el('mis-title').textContent = state.missionHud.title;
      el('mis-obj').textContent = state.missionHud.obj;
      el('mis-dist').textContent = state.missionHud.sub;
    } else mh.classList.add('hidden');

    const rch = el('hud-race');
    if (state.raceHud) {
      rch.classList.remove('hidden');
      el('race-time').textContent = `${state.raceHud.time.toFixed(1)} s`;
      el('race-gate').textContent = `检查点: ${state.raceHud.gateIdx}/${state.raceHud.total} · ${state.raceHud.nextLabel}`;
    } else rch.classList.add('hidden');

    const bar = el('weapon-hotbar');
    if (!bar.dataset.built || bar.dataset.active !== state.activeWeaponId || bar.dataset.owned !== JSON.stringify(state.ownedWeapons)) {
      bar.dataset.built = '1'; bar.dataset.active = state.activeWeaponId; bar.dataset.owned = JSON.stringify(state.ownedWeapons);
      bar.innerHTML = WEAPONS_DATA.map((w) => {
        const has = !!state.ownedWeapons[w.id];
        return `<div class="w-slot ${w.id === state.activeWeaponId ? 'active' : ''} ${has ? '' : 'locked'}" data-wslot="${w.id}"><div style="font-weight:800;color:${w.color};">${w.slot}.${w.name.slice(0, 4)}</div><div style="font-size:10px;color:#94a3b8;">${has ? '可用' : `$${w.price}`}</div></div>`;
      }).join('');
      bar.querySelectorAll('[data-wslot]').forEach((s) => { s.onclick = () => callbacks.onEquipWeapon(s.getAttribute('data-wslot')); });
    }

    if (!updateHUD._lastM || state.timeNow - updateHUD._lastM > 0.05) {
      updateHUD._lastM = state.timeNow;
      const mc = el('minimap-canvas'), ctx = mc.getContext('2d'), W = mc.width, H = mc.height, cx = W * 0.5, cy = H * 0.5, sc = 0.24;
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#072236'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.playerYaw);
      ctx.fillStyle = '#1f4434';
      for (const r of LAND_RECTS) ctx.fillRect((r.xMin - state.playerPos.x) * sc, (r.zMin - state.playerPos.z) * sc, (r.xMax - r.xMin) * sc, (r.zMax - r.zMin) * sc);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 4;
      for (const seg of ROAD_SEGMENTS) {
        const x0 = ((seg.axis === 'z' ? seg.coord : seg.min) - state.playerPos.x) * sc, y0 = ((seg.axis === 'z' ? seg.min : seg.coord) - state.playerPos.z) * sc;
        const x1 = ((seg.axis === 'z' ? seg.coord : seg.max) - state.playerPos.x) * sc, y1 = ((seg.axis === 'z' ? seg.max : seg.coord) - state.playerPos.z) * sc;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      for (const b of BRIDGE_DEFS) {
        const x0 = ((b.axis === 'z' ? b.coord : b.spanStart) - state.playerPos.x) * sc, y0 = ((b.axis === 'z' ? b.spanStart : b.coord) - state.playerPos.z) * sc;
        const x1 = ((b.axis === 'z' ? b.coord : b.spanEnd) - state.playerPos.x) * sc, y1 = ((b.axis === 'z' ? b.spanEnd : b.coord) - state.playerPos.z) * sc;
        ctx.strokeStyle = b.color; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      ctx.fillStyle = '#fbbf24';
      for (const pr of PROPERTIES_DATA) {
        const dx = (pr.tpPos[0] - state.playerPos.x) * sc, dy = (pr.tpPos[2] - state.playerPos.z) * sc;
        if (dx * dx + dy * dy < 84 * 84) ctx.fillRect(dx - 3, dy - 3, 6, 6);
      }
      for (const v of state.vehicles) {
        const dx = (v.pos.x - state.playerPos.x) * sc, dy = (v.pos.z - state.playerPos.z) * sc;
        if (dx * dx + dy * dy < 84 * 84) { ctx.fillStyle = v.spec.isPolice ? '#ef4444' : '#38bdf8'; ctx.fillRect(dx - 2, dy - 2, 4, 4); }
      }
      ctx.restore();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(cx, cy - 7); ctx.lineTo(cx - 5, cy + 6); ctx.lineTo(cx + 5, cy + 6); ctx.closePath(); ctx.fill();
    }
  };

  return {
    setLoadProgress: (msg, pct) => { el('load-progress').style.width = `${pct}%`; el('load-status').textContent = msg; },
    enableStartButtons: (sum) => {
      el('btn-start-free').disabled = false;
      if (sum) { el('btn-reset-save').classList.remove('hidden'); el('save-summary').textContent = sum; }
      else { el('btn-reset-save').classList.add('hidden'); el('save-summary').textContent = ''; }
    },
    hideLaunchShowHud: () => { el('launch-overlay').classList.add('hidden'); el('hud').classList.remove('hidden'); },
    showToast, showCombo, openMissionsModal, openMapModal, openCodexModal, openModesModal, openShopModal, openSaveModal, openSettingsModal, openMultiplayerModal, refreshMultiplayerModal, updateMultiplayerChat, focusChatInput, isChatInputFocused, showTourOverlay, closeAllModals,
    isModalOpen: () => activeModal !== null, updateHUD
  };
}

window.BridgeUI = { createInterfaceManager };

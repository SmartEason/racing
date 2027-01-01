# 跑山 136
play: https://smarteason.github.io/racing/

以縣道 136（台中太平—赤崁頂—南投國姓）真實路線與地形製作的 3D 機車跑山網頁遊戲。

- 直接用瀏覽器開 `index.html` 就能玩，不需安裝或架站（需 Chrome / Edge / Safari 新版）。
- `dist/paoshan136.html` 是打包成單一檔案的版本，方便傳給朋友。改完程式後執行 `python tools/bundle.py` 重新產生。這個指令也會更新 `index.html` 裡的 `?v=` 版本號，上傳網站後瀏覽器才不會混用新舊檔案。
- 放到 GitHub Pages 時，至少要上傳 `index.html`、`style.css`、`js/`、`lib/`。
- 覺得卡：先把畫質改成「順暢」。電腦有獨立顯卡卻跑在內顯時，照遊戲主畫面右上角「怎麼切換？」的步驟改（網頁無法強制切換）。`tools/bench.js` 可以量顯示卡每格耗時。
- 發新版時：在 `js/version.js` 最上面加一筆更新紀錄（第一筆就是目前版本），再執行 `python tools/bundle.py`。

## Discord 更新通知

推送的內容只要讓 `js/version.js` 多出新版本，GitHub 就會等網站更新完，自動把更新紀錄貼到 Discord（`.github/workflows/discord.yml`、`tools/discord_log.py`）。第一次要設定：

1. Discord：頻道設定 → 整合 → Webhook → 新增 Webhook → 複製 Webhook 網址。
2. GitHub：這個儲存庫的 Settings → Secrets and variables → Actions → New repository secret，名稱填 `DISCORD_WEBHOOK`，內容貼上網址。
3. 補發或測試：Actions → 「Discord 更新通知」→ Run workflow，填要發最新幾個版本。

Webhook 網址等於發文權限，不要寫進程式碼或貼給別人；外流了就到 Discord 刪掉重建。想先看訊息內容：`python tools/discord_log.py --print`。

## 操作（都能在「按鍵設定」改）

W 油門、S 煞車、A／D 傾車、空白鍵半力（按住時油門和傾車出一半、煞車約三成）、↑／↓ 進退檔（手排時）、C 視角、R 扶車、H 喇叭、F 閃大燈、L 切換大燈（自動／常開／常關）、Esc 暫停。前車只有聽到喇叭或看到閃燈才會靠邊讓道。

搖桿：接上手把、飛行搖桿、方向盤或踏板，按任一顆鍵就會偵測到，和鍵盤可以同時用。油門、煞車、傾角都是線性。手把預設左搖桿傾車、RT 油門、LT 煞車、RB／LB 進退檔、A 喇叭、X 閃大燈、Y 視角、Menu 發動或暫停；飛行搖桿預設左右傾車、前推加油、後拉煞車。到「設定 → 搖桿」可以改配置、死區、行程和震動。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `js/game.js` | 流程、路線清單、獎金（`PAY`）與壓線判定、鏡頭、HUD、選單 |
| `js/bike.js` | 三台車的規格（`SPECS`；`lat` 太小會推頭；`lean` 是極限傾角，壓到底就停住；白牌各階動力在 `ENG`，改秒數或極速後要跑 `python tools/fit_scooter.py` 重算 `b`、`x`；避震軟硬在 `sus`）、曲面放樣工具（`surf`）、三台車模型、摔車時飛出去的騎士 |
| `js/motor.js` | 黃牌街車與紅牌仿賽的車體、引擎、輪子；`mark('sw')`、`mark('sk')` 標記會跟著避震動的零件 |
| `js/rider.js` | 騎士骨架：坐姿與側掛的數值都在 `POSE`（`hang` 是側掛到底的量），手腳自動對到握把和踏板；外套擺動的力道 |
| `js/hit.js` | 貼身碰撞：從模型量出玩家與車輛的外形。想更寬鬆就加大 `SLIM`（公尺） |
| `js/physics.js` | 前後輪抓地力、煞車、檔位、摔車、AI。改動會影響秒數時，把 `K.ver` 裡該車的版本加一，讓該車舊紀錄失效 |
| `js/input.js` | 按鍵對應、漸進力道（半力煞車是 `HALF_BRAKE`）、觸控，並把搖桿的值併進來 |
| `js/pad.js` | 搖桿：預設配置（`defaults`）、重新指定、死區與曲線、震動、用搖桿操作選單 |
| `js/garage.js` | 車庫：買車價格（`BIKES`）、改裝效果與價格（`UP`、`LV`）、塗裝與安全帽 |
| `js/settings.js` | 騎法／按鍵／畫質設定視窗、三種騎法的內容（`PRESETS`） |
| `js/world.js` | 天色（`TIMES`）、地形、植被、護欄、標誌、建物、地標 |
| `js/traffic.js` | 車流：看到玩家或倒地的人會煞停、碰撞後停車、讓道、超車（`overtake`、`clearFor`） |
| `js/npc.js` | 路上的車款表（`VAR`：外形、顏色）與電動機車、復古速克達、檔車、腳踏車的外形 |
| `js/track.js` | 路線與高程解碼、曲率、彎道分析；路側邊界（`lim`、`ek`，由 `world.js` 的 `planEdges` 排好）與桿子（`posts`） |
| `js/cluster.js` | 白牌的液晶儀表：外框、畫面與開機自檢（`tools/clusterview.js` 可和影片截圖對照） |
| `js/scooter.js` | 白牌速克達：組裝車殼、燈、把手、避震等零件（`panel` 折面工具） |
| `js/scbody.js` | 白牌車殼的控制網格（自動產生，不要手改）。要改外形就改 `tools/scooter/points.py`，再執行 `python tools/scooter/cage.py` |
| `js/subdiv.js` | 細分曲面：把控制網格變成有銳利折線的車殼 |
| `js/cars.js` | 路上四輪車的車身（`SPEC` 是各車尺寸與曲線） |
| `js/engine.js` | 引擎聲合成：點火順序、排氣管長度、消音器共鳴都在 `KIND` |
| `js/helmet2.js` | 安全帽「圓弧款」：由環繞影片量出的曲面表、眼窗、鏡片、風口與彩繪（`livery`）；用 `tools/helmetview.js` 和影片畫面比對 |
| `js/helmet3.js` | 安全帽「碳纖維款」：由環繞影片刻出的曲面表、碳纖維材質、尾翼與各風口零件；比對用 `helmetView([...],{h:3})` |
| `js/helmet.js` | NPC 與「順暢」畫質用的安全帽、防風外套貼圖與字樣 |
| `js/version.js` | 版本號與更新紀錄 |
| `js/mirror.js` | 後照鏡與路口反光鏡的即時反射（「順暢」檔關閉） |
| `js/textures.js`、`js/audio.js` | 程式產生的貼圖與音效（系統、介面、引擎、環境四組音量） |
| `js/assets.js` | 實拍材質、植物、天空與騎士（自動產生）。「順暢」畫質不會載入 |
| `tools/serve.py` | 開發用本機伺服器（不快取） |
| `tools/simtest.js`、`uptest.js`、`powertest.js`、`sustest.js`、`closeup.js`、`ridertest.js`、`devtest.js`、`npctest.js`、`passtest.js`（超車）、`padtest.js`（模擬搖桿）、`envcheck.js`（全線空氣牆與穿模掃描）、`edgetest.js`（沿路側騎）、`soundtest.js`（引擎聲頻譜）、`overlay.js`（把白牌疊在參考照片上對位；照片不放進 git）、`bench.js`、`live.js`、`shots.js`、`mirrortest.js`、`look.js`、`refview.js`（`boot.js` 一次全部載入） | 在主控台載入的物理、操作、車流、效能、鏡面與音量測試，以及多角度外觀拼圖（`sheet`） |
| `tools/make_materials.py`、`make_plants.py`、`make_sky.py`、`make_road.py`、`tools/bake/`、`build_assets.py`、`put_rider.py`（只換騎士） | 把下載的免費素材轉成 `js/assets.js` |
| `tools/build_data.py` | 由 `data/` 重建 `js/data136.js` |

素材來源與授權見 [CREDITS.md](CREDITS.md)。

路線資料 © OpenStreetMap contributors（ODbL）。高程取自 Terrain Tiles（AWS Open Data）。3D 引擎 three.js r160（MIT）。

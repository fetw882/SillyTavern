// SillyTavern SaaS Bridge Extension
// 专为 SillyTavern 扩展系统设计

// 扩展初始化函数
(function() {
    'use strict';
    
    console.log('[SaaS Bridge ST] Extension loading...');
    
    // 从环境变量或配置中获取后端URL
    const BACKEND_URL = window.SAAS_BACKEND_URL || 'http://host.docker.internal:3000';
    const JWT_KEY = 'saas_jwt';
    const LAST_UID_KEY = 'saas_last_uid';
    const ANN_URL = BACKEND_URL + '/api/announcement';
    const SETTINGS_GET = BACKEND_URL + '/api/settings/me';
    const SETTINGS_SET = BACKEND_URL + '/api/settings/me';
    const SNAP_GET = BACKEND_URL + '/api/chats/snapshot';
    const SNAP_SET = BACKEND_URL + '/api/chats/snapshot';
    const REFRESH_URL = BACKEND_URL + '/api/auth/refresh';
    
    // 全局变量暴露到 window，确保可访问
    let showAnnouncementFunc = null;
    let syncInterval = null;
    let refreshInterval = null;
    
    // 检查是否运行在SaaS环境中
    function isSaaSEnvironment() {
        return window.SAAS_USER_TOKEN || localStorage.getItem(JWT_KEY);
    }
    
    // 样式注入
    function injectStyles() {
        if (document.getElementById('saas-bridge-st-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'saas-bridge-st-styles';
        style.textContent = `
            .saas-st-modal{position:fixed;inset:0;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;z-index:99999}
            .saas-st-box{width:min(650px,90vw);max-height:80vh;overflow:auto;background:#1a1a1a;color:#e5e7eb;padding:24px;border-radius:12px;border:2px solid #374151;box-shadow:0 20px 25px -5px rgba(0,0,0,.5)}
            .saas-st-box h3{margin:0 0 16px;color:#fff;font-size:20px;font-weight:600}
            .saas-st-box button{margin-top:16px;border:none;background:#2563eb;color:#fff;padding:12px 20px;border-radius:6px;cursor:pointer;font-size:14px;font-weight:500}
            .saas-st-box button:hover{background:#1d4ed8}
            .saas-st-bell{position:fixed;right:20px;top:80px;z-index:9998;background:#2563eb;color:#fff;border:none;border-radius:50%;width:52px;height:52px;cursor:pointer;box-shadow:0 4px 15px rgba(0,0,0,.4);font-size:22px;transition:all 0.2s}
            .saas-st-bell:hover{background:#1d4ed8;transform:scale(1.1)}
            .saas-st-logout{position:fixed;right:20px;bottom:100px;z-index:9998;background:#dc2626;color:#fff;border:none;border-radius:8px;padding:10px 16px;cursor:pointer;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,.3);transition:all 0.2s}
            .saas-st-logout:hover{background:#b91c1c;transform:translateY(-1px)}
        `;
        document.head.appendChild(style);
        console.log('[SaaS Bridge ST] Styles injected');
    }
    
    // Token 捕获
    function captureTokenFromURL() {
        try {
            const url = new URL(location.href);
            const token = url.searchParams.get('token');
            if (token) {
                localStorage.setItem(JWT_KEY, token);
                url.searchParams.delete('token');
                history.replaceState({}, document.title, url.toString());
                console.log('[SaaS Bridge ST] Token captured from URL');
                
                // 延迟显示公告，确保页面已加载
                setTimeout(() => {
                    if (showAnnouncementFunc) showAnnouncementFunc(true);
                }, 1000);
                
                return true;
            }
        } catch (e) {
            console.warn('[SaaS Bridge ST] Token capture failed:', e);
        }
        return false;
    }
    
    // 公告显示函数
    function showAnnouncement(force = false) {
        // 检查是否已有公告显示
        if (!force && document.querySelector('.saas-st-modal')) return;
        
        const jwt = localStorage.getItem(JWT_KEY);
        const headers = jwt ? { Authorization: 'Bearer ' + jwt } : {};
        
        console.log('[SaaS Bridge ST] Fetching announcement, JWT:', !!jwt);
        
        fetch(ANN_URL, { headers })
            .then(response => response.json())
            .then(data => {
                console.log('[SaaS Bridge ST] Announcement data:', data.html?.length || 0, 'chars');
                
                // 移除现有公告
                const existing = document.querySelector('.saas-st-modal');
                if (existing) existing.remove();
                
                // 创建公告弹窗
                const modal = document.createElement('div');
                modal.className = 'saas-st-modal';
                modal.innerHTML = `
                    <div class="saas-st-box">
                        <h3>🚀 SaaS 服务公告</h3>
                        <div>${data.html || '暂无公告内容'}</div>
                        <button onclick="this.closest('.saas-st-modal').remove()">我知道了</button>
                    </div>
                `;
                
                // 点击背景关闭
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) modal.remove();
                });
                
                document.body.appendChild(modal);
                console.log('[SaaS Bridge ST] Announcement displayed');
            })
            .catch(error => {
                console.warn('[SaaS Bridge ST] Announcement failed:', error);
                if (force) {
                    alert('无法连接到 SaaS 服务器，请检查后端是否运行在 localhost:3000');
                }
            });
    }
    
    // 保存函数引用
    showAnnouncementFunc = showAnnouncement;
    
    // 铃铛按钮
    function injectBellButton() {
        if (document.getElementById('saas-st-bell')) return;
        
        const bell = document.createElement('button');
        bell.id = 'saas-st-bell';
        bell.className = 'saas-st-bell';
        bell.title = '查看 SaaS 公告';
        bell.innerHTML = '🔔';
        bell.addEventListener('click', () => showAnnouncement(true));
        
        document.body.appendChild(bell);
        console.log('[SaaS Bridge ST] Bell button injected');
    }
      // 登出按钮
    function injectLogoutButton() {
        if (document.getElementById('saas-st-logout')) return;
        
        const logout = document.createElement('button');
        logout.id = 'saas-st-logout';
        logout.className = 'saas-st-logout';
        logout.title = '退出 SaaS 登录';
        logout.textContent = '退出登录';
        logout.addEventListener('click', () => {
            if (confirm('确定要退出 SaaS 登录吗？页面将刷新。')) {
                localStorage.removeItem(JWT_KEY);
                localStorage.removeItem('saas_last_uid');
                console.log('[SaaS Bridge ST] Logout completed');
                location.reload();
            }
        });
        
        document.body.appendChild(logout);
        console.log('[SaaS Bridge ST] Logout button injected');
    }
    
    // === 高级功能实现 ===
    
    // 1. API 自动配置
    async function configureSTAPI() {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            console.log('[SaaS Bridge ST] Configuring SillyTavern API settings...');
            
            // 等待 SillyTavern 设置对象加载
            let attempts = 0;
            while (typeof window.settings === 'undefined' && attempts < 50) {
                await new Promise(resolve => setTimeout(resolve, 100));
                attempts++;
            }
            
            if (typeof window.settings !== 'undefined') {
                // 配置 API 提供商
                window.settings.api_provider = 'openai';
                window.settings.api_url_openai = OPENAI_BASE;
                window.settings.api_key_openai = jwt;
                
                // 触发设置保存
                if (typeof window.saveSettings === 'function') {
                    window.saveSettings();
                }
                
                console.log('[SaaS Bridge ST] API settings configured successfully');
            } else {
                console.warn('[SaaS Bridge ST] SillyTavern settings not available');
            }
        } catch (e) {
            console.warn('[SaaS Bridge ST] API configuration failed:', e);
        }
    }
    
    // 2. 云端设置同步
    async function syncCloudSettings() {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            const response = await fetch(SETTINGS_GET, {
                headers: { Authorization: 'Bearer ' + jwt }
            });
            
            if (response.ok) {
                const cloudSettings = await response.json();
                console.log('[SaaS Bridge ST] Cloud settings loaded:', cloudSettings);
                
                // 应用到 SillyTavern
                if (typeof window.settings !== 'undefined' && cloudSettings) {
                    if (cloudSettings.model) window.settings.openai_model = cloudSettings.model;
                    if (typeof cloudSettings.temperature === 'number') window.settings.temp_openai = cloudSettings.temperature;
                    
                    // 保存设置
                    if (typeof window.saveSettings === 'function') {
                        window.saveSettings();
                    }
                    
                    console.log('[SaaS Bridge ST] Cloud settings applied');
                }
            }
        } catch (e) {
            console.warn('[SaaS Bridge ST] Cloud settings sync failed:', e);
        }
    }
    
    // 3. 聊天快照同步
    async function syncSnapshots() {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            // 拉取云端快照
            const response = await fetch(SNAP_GET, {
                headers: { Authorization: 'Bearer ' + jwt }
            });
            
            if (response.ok) {
                const cloudSnapshot = await response.json();
                console.log('[SaaS Bridge ST] Cloud snapshot loaded, keys:', Object.keys(cloudSnapshot || {}));
                
                // 恢复非 SillyTavern 核心数据
                if (cloudSnapshot && typeof cloudSnapshot === 'object') {
                    for (const [key, value] of Object.entries(cloudSnapshot)) {
                        if (!key.startsWith('st_') && !key.startsWith('saas_')) {
                            localStorage.setItem(key, value);
                        }
                    }
                }
            }
        } catch (e) {
            console.warn('[SaaS Bridge ST] Snapshot sync failed:', e);
        }
    }
    
    // 快照推送（防抖）
    let pushTimeout;
    async function pushSnapshot() {
        clearTimeout(pushTimeout);
        pushTimeout = setTimeout(async () => {
            const jwt = localStorage.getItem(JWT_KEY);
            if (!jwt) return;
            
            try {
                const snapshot = {};
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && !key.startsWith('saas_') && !key.startsWith('st_')) {
                        snapshot[key] = localStorage.getItem(key);
                    }
                }
                
                await fetch(SNAP_SET, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: 'Bearer ' + jwt
                    },
                    body: JSON.stringify(snapshot)
                });
                
                console.log('[SaaS Bridge ST] Snapshot pushed, keys:', Object.keys(snapshot).length);
            } catch (e) {
                console.warn('[SaaS Bridge ST] Snapshot push failed:', e);
            }
        }, 2000);
    }
    
    // 4. 自动 Token 刷新
    async function refreshToken() {
        try {
            const response = await fetch(REFRESH_URL, {
                method: 'POST',
                credentials: 'include'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data?.token) {
                    localStorage.setItem(JWT_KEY, data.token);
                    console.log('[SaaS Bridge ST] Token refreshed successfully');
                    
                    // 重新配置 API
                    await configureSTAPI();
                    return true;
                }
            }
        } catch (e) {
            console.warn('[SaaS Bridge ST] Token refresh failed:', e);
        }
        return false;
    }
    
    // 5. 账号切换检测
    function parseUidFromJWT() {
        const token = localStorage.getItem(JWT_KEY);
        if (!token) return null;
        try {
            return JSON.parse(atob(token.split('.')[1])).sub;
        } catch {
            return null;
        }
    }
    
    async function detectAccountSwitch() {
        const currentUid = parseUidFromJWT();
        const lastUid = localStorage.getItem(LAST_UID_KEY);
        
        if (currentUid && lastUid && currentUid !== lastUid) {
            console.log('[SaaS Bridge ST] Account switch detected:', lastUid, '→', currentUid);
            
            // 清除上一个用户的数据
            await wipeLocalData();
            
            // 同步新用户的数据
            await syncSnapshots();
            await syncCloudSettings();
            
            localStorage.setItem(LAST_UID_KEY, currentUid);
            
            // 显示切换提示
            showAnnouncement(true);
        } else if (currentUid) {
            localStorage.setItem(LAST_UID_KEY, currentUid);
        }
    }
    
    async function wipeLocalData() {
        try {
            // 清除 IndexedDB
            if (indexedDB.databases) {
                const dbs = await indexedDB.databases();
                for (const db of dbs) {
                    if (db?.name) indexedDB.deleteDatabase(db.name);
                }
            }
            
            // 清除 sessionStorage
            sessionStorage.clear();
            
            // 清除非核心 localStorage
            const keepPrefixes = ['saas_', 'st_'];
            const removeKeys = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && !keepPrefixes.some(p => key.startsWith(p))) {
                    removeKeys.push(key);
                }
            }
            removeKeys.forEach(key => localStorage.removeItem(key));
            
            console.log('[SaaS Bridge ST] Local data wiped, removed:', removeKeys.length, 'items');
        } catch (e) {
            console.warn('[SaaS Bridge ST] Data wipe failed:', e);
        }
    }
    
    // 6. 订阅状态监控
    async function checkSubscriptionStatus() {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            const response = await fetch(ANN_URL, {
                headers: { Authorization: 'Bearer ' + jwt }
            });
            
            if (response.status === 402) {
                // 订阅已过期
                console.warn('[SaaS Bridge ST] Subscription expired');
                alert('您的订阅已过期，请续费后继续使用。页面将跳转到续费页面。');
                window.open('http://localhost:5500/', '_blank');
                return false;
            } else if (response.ok) {
                const data = await response.json();
                // 解析剩余天数（从公告HTML中提取）
                const match = data.html?.match(/剩余：(\d+)天/);
                if (match) {
                    const daysLeft = parseInt(match[1]);
                    if (daysLeft <= 3) {
                        console.warn('[SaaS Bridge ST] Subscription expiring soon:', daysLeft, 'days');
                        // 不频繁提醒，每天最多一次
                        const lastWarning = localStorage.getItem('saas_last_warning');
                        const today = new Date().toDateString();
                        if (lastWarning !== today) {
                            alert(`您的订阅还有 ${daysLeft} 天到期，请及时续费。`);
                            localStorage.setItem('saas_last_warning', today);
                        }
                    }
                }
                return true;
            }
        } catch (e) {
            console.warn('[SaaS Bridge ST] Subscription check failed:', e);
        }
        return false;
    }
      // === 角色数据同步功能 ===
    
    const CHARACTERS_API = OPENAI_BASE + '/api/characters';
    const WORLDS_API = OPENAI_BASE + '/api/worlds';
    const ASSETS_API = OPENAI_BASE + '/api/assets';
    
    // 角色数据同步
    async function syncCharacters() {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            console.log('[SaaS Bridge ST] Starting character sync...');
            
            // 1. 获取云端角色数据
            const response = await fetch(CHARACTERS_API, {
                headers: { Authorization: 'Bearer ' + jwt }
            });
            
            if (!response.ok) {
                throw new Error(`Failed to fetch characters: ${response.status}`);
            }
            
            const cloudCharacters = await response.json();
            console.log('[SaaS Bridge ST] Cloud characters loaded:', cloudCharacters.length);
            
            // 2. 获取本地角色数据（等待 SillyTavern 加载）
            let attempts = 0;
            while (typeof window.characters === 'undefined' && attempts < 50) {
                await new Promise(resolve => setTimeout(resolve, 100));
                attempts++;
            }
            
            if (typeof window.characters === 'undefined') {
                console.warn('[SaaS Bridge ST] SillyTavern characters not available');
                return;
            }
            
            const localCharacters = window.characters || [];
            console.log('[SaaS Bridge ST] Local characters count:', localCharacters.length);
            
            // 3. 合并角色数据
            await mergeCharacterData(cloudCharacters, localCharacters);
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Character sync failed:', e);
        }
    }
    
    // 合并角色数据
    async function mergeCharacterData(cloudCharacters, localCharacters) {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            // 创建本地角色映射（按名称）
            const localMap = new Map();
            localCharacters.forEach(char => {
                if (char.name) localMap.set(char.name, char);
            });
            
            // 创建云端角色映射
            const cloudMap = new Map();
            cloudCharacters.forEach(char => {
                if (char.name) cloudMap.set(char.name, char);
            });
            
            let syncCount = 0;
            
            // 下载云端新角色到本地
            for (const cloudChar of cloudCharacters) {
                if (!localMap.has(cloudChar.name)) {
                    console.log('[SaaS Bridge ST] Downloading character:', cloudChar.name);
                    await downloadCharacterToLocal(cloudChar);
                    syncCount++;
                }
            }
            
            // 上传本地新角色到云端
            for (const localChar of localCharacters) {
                if (!cloudMap.has(localChar.name)) {
                    console.log('[SaaS Bridge ST] Uploading character:', localChar.name);
                    await uploadCharacterToCloud(localChar);
                    syncCount++;
                }
            }
            
            // 更新修改时间较新的角色
            for (const [name, cloudChar] of cloudMap) {
                const localChar = localMap.get(name);
                if (localChar) {
                    const cloudTime = new Date(cloudChar.updated_at || 0).getTime();
                    const localTime = new Date(localChar.create_date || 0).getTime();
                    
                    if (cloudTime > localTime) {
                        console.log('[SaaS Bridge ST] Updating local character:', name);
                        await downloadCharacterToLocal(cloudChar);
                        syncCount++;
                    } else if (localTime > cloudTime) {
                        console.log('[SaaS Bridge ST] Updating cloud character:', name);
                        await updateCharacterInCloud(localChar, cloudChar.id);
                        syncCount++;
                    }
                }
            }
            
            if (syncCount > 0) {
                console.log(`[SaaS Bridge ST] Character sync completed: ${syncCount} changes`);
                
                // 触发 SillyTavern 重新加载角色列表
                if (typeof window.getCharacters === 'function') {
                    window.getCharacters();
                }
                if (typeof window.reloadCharactersList === 'function') {
                    window.reloadCharactersList();
                }
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Character merge failed:', e);
        }
    }
    
    // 下载角色到本地
    async function downloadCharacterToLocal(cloudChar) {
        try {
            // 转换云端角色格式为 SillyTavern 格式
            const stCharacter = {
                name: cloudChar.name,
                description: cloudChar.description || '',
                personality: cloudChar.personality || '',
                scenario: cloudChar.scenario || '',
                first_mes: cloudChar.first_mes || '',
                avatar: cloudChar.avatar_url || 'default.png',
                create_date: cloudChar.created_at || Date.now(),
                talkativeness: '0.5',
                fav: false,
                tags: [],
                spec: 'chara_card_v2',
                spec_version: '2.0',
                data: {
                    name: cloudChar.name,
                    description: cloudChar.description || '',
                    personality: cloudChar.personality || '',
                    scenario: cloudChar.scenario || '',
                    first_mes: cloudChar.first_mes || '',
                    mes_example: '',
                    creator_notes: '',
                    system_prompt: '',
                    post_history_instructions: '',
                    alternate_greetings: [],
                    character_book: null,
                    tags: cloudChar.tags ? JSON.parse(cloudChar.tags) : [],
                    creator: '',
                    character_version: '',
                    extensions: cloudChar.metadata ? JSON.parse(cloudChar.metadata) : {}
                }
            };
            
            // 保存到 SillyTavern 本地存储
            if (typeof window.characters !== 'undefined') {
                window.characters.push(stCharacter);
                
                // 保存到 localStorage
                localStorage.setItem('characters', JSON.stringify(window.characters));
                
                console.log('[SaaS Bridge ST] Character downloaded:', cloudChar.name);
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Download character failed:', e);
        }
    }
    
    // 上传角色到云端
    async function uploadCharacterToCloud(localChar) {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            const characterData = {
                name: localChar.name,
                description: localChar.description || localChar.data?.description || '',
                personality: localChar.personality || localChar.data?.personality || '',
                scenario: localChar.scenario || localChar.data?.scenario || '',
                first_mes: localChar.first_mes || localChar.data?.first_mes || '',
                avatar_url: localChar.avatar || 'default.png',
                tags: JSON.stringify(localChar.data?.tags || []),
                metadata: JSON.stringify(localChar.data?.extensions || {})
            };
            
            const response = await fetch(CHARACTERS_API, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'Bearer ' + jwt
                },
                body: JSON.stringify(characterData)
            });
            
            if (response.ok) {
                console.log('[SaaS Bridge ST] Character uploaded:', localChar.name);
            } else {
                throw new Error(`Upload failed: ${response.status}`);
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Upload character failed:', e);
        }
    }
    
    // 更新云端角色
    async function updateCharacterInCloud(localChar, cloudId) {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            const characterData = {
                name: localChar.name,
                description: localChar.description || localChar.data?.description || '',
                personality: localChar.personality || localChar.data?.personality || '',
                scenario: localChar.scenario || localChar.data?.scenario || '',
                first_mes: localChar.first_mes || localChar.data?.first_mes || '',
                avatar_url: localChar.avatar || 'default.png',
                tags: JSON.stringify(localChar.data?.tags || []),
                metadata: JSON.stringify(localChar.data?.extensions || {})
            };
            
            const response = await fetch(`${CHARACTERS_API}/${cloudId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'Bearer ' + jwt
                },
                body: JSON.stringify(characterData)
            });
            
            if (response.ok) {
                console.log('[SaaS Bridge ST] Character updated in cloud:', localChar.name);
            } else {
                throw new Error(`Update failed: ${response.status}`);
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Update character failed:', e);
        }
    }
    
    // 角色变化监听器
    function watchCharacterChanges() {
        // 监听 localStorage 中角色数据的变化
        const originalSetItem = localStorage.setItem;
        localStorage.setItem = function(key, value) {
            originalSetItem.call(this, key, value);
            
            if (key === 'characters') {
                console.log('[SaaS Bridge ST] Characters changed, scheduling sync...');
                // 防抖同步
                clearTimeout(window.characterSyncTimeout);
                window.characterSyncTimeout = setTimeout(syncCharacters, 3000);
            }
        };
        
        // 监听角色数组变化
        if (typeof window.characters !== 'undefined') {
            let lastCharacterCount = window.characters.length;
            
            setInterval(() => {
                if (typeof window.characters !== 'undefined' && window.characters.length !== lastCharacterCount) {
                    console.log('[SaaS Bridge ST] Character count changed:', lastCharacterCount, '→', window.characters.length);
                    lastCharacterCount = window.characters.length;
                    
                    // 延迟同步，避免频繁调用
                    clearTimeout(window.characterSyncTimeout);
                    window.characterSyncTimeout = setTimeout(syncCharacters, 3000);
                }
            }, 5000);
        }
    }    // 世界设定数据同步
    async function syncWorlds() {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            console.log('[SaaS Bridge ST] Starting world sync...');
            
            // 获取云端世界设定数据
            const response = await fetch(WORLDS_API, {
                headers: { Authorization: 'Bearer ' + jwt }
            });
            
            if (!response.ok) {
                throw new Error(`Failed to fetch worlds: ${response.status}`);
            }
            
            const cloudWorlds = await response.json();
            console.log('[SaaS Bridge ST] Cloud worlds loaded:', cloudWorlds.length);
            
            // 获取本地世界设定数据
            let attempts = 0;
            while (typeof window.world_info === 'undefined' && attempts < 50) {
                await new Promise(resolve => setTimeout(resolve, 100));
                attempts++;
            }
            
            if (typeof window.world_info === 'undefined') {
                console.warn('[SaaS Bridge ST] SillyTavern world_info not available');
                return;
            }
            
            const localWorlds = window.world_info?.globalSelect || [];
            console.log('[SaaS Bridge ST] Local worlds count:', localWorlds.length);
            
            // 合并世界设定数据
            await mergeWorldData(cloudWorlds, localWorlds);
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] World sync failed:', e);
        }
    }
    
    // 合并世界设定数据
    async function mergeWorldData(cloudWorlds, localWorlds) {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            const localMap = new Map();
            localWorlds.forEach(world => {
                if (world.name) localMap.set(world.name, world);
            });
            
            const cloudMap = new Map();
            cloudWorlds.forEach(world => {
                if (world.name) cloudMap.set(world.name, world);
            });
            
            let syncCount = 0;
            
            // 下载云端新世界到本地
            for (const cloudWorld of cloudWorlds) {
                if (!localMap.has(cloudWorld.name)) {
                    console.log('[SaaS Bridge ST] Downloading world:', cloudWorld.name);
                    await downloadWorldToLocal(cloudWorld);
                    syncCount++;
                }
            }
            
            // 上传本地新世界到云端
            for (const localWorld of localWorlds) {
                if (!cloudMap.has(localWorld.name)) {
                    console.log('[SaaS Bridge ST] Uploading world:', localWorld.name);
                    await uploadWorldToCloud(localWorld);
                    syncCount++;
                }
            }
            
            if (syncCount > 0) {
                console.log(`[SaaS Bridge ST] World sync completed: ${syncCount} changes`);
                
                // 触发 SillyTavern 重新加载世界列表
                if (typeof window.updateWorldInfoList === 'function') {
                    window.updateWorldInfoList();
                }
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] World merge failed:', e);
        }
    }
    
    // 下载世界设定到本地
    async function downloadWorldToLocal(cloudWorld) {
        try {
            const stWorld = {
                name: cloudWorld.name,
                description: cloudWorld.description || '',
                date_added: cloudWorld.created_at || Date.now(),
                entries: cloudWorld.entries ? JSON.parse(cloudWorld.entries) : [],
                metadata: cloudWorld.metadata ? JSON.parse(cloudWorld.metadata) : {}
            };
            
            if (typeof window.world_info !== 'undefined') {
                if (!window.world_info.globalSelect) {
                    window.world_info.globalSelect = [];
                }
                window.world_info.globalSelect.push(stWorld);
                localStorage.setItem('world_info', JSON.stringify(window.world_info));
                console.log('[SaaS Bridge ST] World downloaded:', cloudWorld.name);
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Download world failed:', e);
        }
    }
    
    // 上传世界设定到云端
    async function uploadWorldToCloud(localWorld) {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            const worldData = {
                name: localWorld.name,
                description: localWorld.description || '',
                entries: JSON.stringify(localWorld.entries || []),
                metadata: JSON.stringify(localWorld.metadata || {})
            };
            
            const response = await fetch(WORLDS_API, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'Bearer ' + jwt
                },
                body: JSON.stringify(worldData)
            });
            
            if (response.ok) {
                console.log('[SaaS Bridge ST] World uploaded:', localWorld.name);
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Upload world failed:', e);
        }
    }
    
    // 添加同步管理界面
    function injectSyncButton() {
        if (document.getElementById('saas-st-sync')) return;
        
        const sync = document.createElement('button');
        sync.id = 'saas-st-sync';
        sync.title = '同步角色和世界设定';
        sync.innerHTML = '🔄';
        sync.style.cssText = `
            position: fixed; right: 20px; top: 140px; z-index: 9998;
            background: #059669; color: #fff; border: none; border-radius: 50%;
            width: 52px; height: 52px; cursor: pointer; font-size: 22px;
            box-shadow: 0 4px 15px rgba(0,0,0,.4); transition: all 0.2s;
        `;
        
        sync.addEventListener('click', async () => {
            sync.innerHTML = '⏳';
            sync.disabled = true;
            
            try {
                await syncCharacters();
                await syncWorlds();
                sync.innerHTML = '✅';
                setTimeout(() => {
                    sync.innerHTML = '🔄';
                    sync.disabled = false;
                }, 2000);
            } catch (e) {
                sync.innerHTML = '❌';
                setTimeout(() => {
                    sync.innerHTML = '🔄';
                    sync.disabled = false;
                }, 2000);
            }
        });
        
        document.body.appendChild(sync);
        console.log('[SaaS Bridge ST] Sync button injected');
    }

    // === 文件上传和资产管理功能 ===
    
    // 文件上传函数
    async function uploadAsset(file, assetType = 'image') {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) {
            throw new Error('未登录，无法上传文件');
        }
        
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            const response = await fetch(`${ASSETS_API}/upload`, {
                method: 'POST',
                headers: {
                    Authorization: 'Bearer ' + jwt
                },
                body: formData
            });
            
            if (response.ok) {
                const result = await response.json();
                console.log('[SaaS Bridge ST] File uploaded:', result.asset);
                return result.asset;
            } else {
                const error = await response.json();
                throw new Error(error.error || '文件上传失败');
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Upload failed:', e);
            throw e;
        }
    }
    
    // 获取用户资产列表
    async function getAssets(assetType = null) {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return [];
        
        try {
            const url = assetType ? `${ASSETS_API}?type=${assetType}` : ASSETS_API;
            const response = await fetch(url, {
                headers: { Authorization: 'Bearer ' + jwt }
            });
            
            if (response.ok) {
                const assets = await response.json();
                console.log('[SaaS Bridge ST] Assets loaded:', assets.length);
                return assets;
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Failed to load assets:', e);
        }
        return [];
    }
    
    // 删除资产
    async function deleteAsset(assetId) {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return false;
        
        try {
            const response = await fetch(`${ASSETS_API}/${assetId}`, {
                method: 'DELETE',
                headers: { Authorization: 'Bearer ' + jwt }
            });
            
            if (response.ok) {
                console.log('[SaaS Bridge ST] Asset deleted:', assetId);
                return true;
            }
            
        } catch (e) {
            console.warn('[SaaS Bridge ST] Failed to delete asset:', e);
        }
        return false;
    }
    
    // 角色头像上传和同步
    async function syncCharacterAvatars() {
        const jwt = localStorage.getItem(JWT_KEY);
        if (!jwt) return;
        
        try {
            // 检查本地角色是否有新头像需要上传
            if (typeof window.characters !== 'undefined') {
                for (const char of window.characters) {
                    if (char.avatar && char.avatar !== 'default.png' && !char.avatar.startsWith('http')) {
                        console.log('[SaaS Bridge ST] Checking avatar for:', char.name);
                        
                        // TODO: 实现头像文件检测和上传逻辑
                        // 这需要访问 SillyTavern 的文件系统，可能需要更深入的集成
                    }
                }
            }
        } catch (e) {
            console.warn('[SaaS Bridge ST] Avatar sync failed:', e);
        }
    }
    
    // 创建文件上传界面
    function createUploadInterface() {
        const uploadDiv = document.createElement('div');
        uploadDiv.id = 'saas-upload-interface';
        uploadDiv.style.cssText = `
            position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
            background: #1a1a1a; color: #e5e7eb; padding: 24px; border-radius: 12px;
            border: 2px solid #374151; box-shadow: 0 20px 25px -5px rgba(0,0,0,.5);
            z-index: 99999; display: none; min-width: 400px;
        `;
        
        uploadDiv.innerHTML = `
            <h3 style="margin: 0 0 16px; color: #fff; font-size: 18px;">文件上传</h3>
            <div style="margin-bottom: 16px;">
                <input type="file" id="saas-file-input" accept="image/*,audio/*" 
                       style="width: 100%; padding: 8px; background: #374151; border: 1px solid #4b5563; color: #e5e7eb; border-radius: 4px;">
            </div>
            <div style="margin-bottom: 16px;">
                <label style="display: block; margin-bottom: 4px; font-size: 14px;">文件类型:</label>
                <select id="saas-asset-type" style="width: 100%; padding: 8px; background: #374151; border: 1px solid #4b5563; color: #e5e7eb; border-radius: 4px;">
                    <option value="image">图片</option>
                    <option value="audio">音频</option>
                    <option value="other">其他</option>
                </select>
            </div>
            <div style="display: flex; gap: 8px; justify-content: flex-end;">
                <button id="saas-upload-cancel" style="background: #6b7280; color: #fff; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer;">取消</button>
                <button id="saas-upload-submit" style="background: #2563eb; color: #fff; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer;">上传</button>
            </div>
        `;
        
        document.body.appendChild(uploadDiv);
        
        // 绑定事件
        document.getElementById('saas-upload-cancel').onclick = () => {
            uploadDiv.style.display = 'none';
        };
        
        document.getElementById('saas-upload-submit').onclick = async () => {
            const fileInput = document.getElementById('saas-file-input');
            const assetType = document.getElementById('saas-asset-type').value;
            
            if (!fileInput.files[0]) {
                alert('请选择文件');
                return;
            }
            
            try {
                const submitBtn = document.getElementById('saas-upload-submit');
                submitBtn.textContent = '上传中...';
                submitBtn.disabled = true;
                
                const asset = await uploadAsset(fileInput.files[0], assetType);
                alert(`文件上传成功！\n文件名: ${asset.original_name}\n类型: ${asset.asset_type}\n大小: ${(asset.file_size / 1024).toFixed(1)} KB`);
                
                uploadDiv.style.display = 'none';
                fileInput.value = '';
                
            } catch (e) {
                alert(`上传失败: ${e.message}`);
            } finally {
                const submitBtn = document.getElementById('saas-upload-submit');
                submitBtn.textContent = '上传';
                submitBtn.disabled = false;
            }
        };
        
        return uploadDiv;
    }
    
    // 添加文件管理按钮
    function injectFileManagerButton() {
        if (document.getElementById('saas-st-files')) return;
        
        const fileBtn = document.createElement('button');
        fileBtn.id = 'saas-st-files';
        fileBtn.title = '文件管理';
        fileBtn.innerHTML = '📁';
        fileBtn.style.cssText = `
            position: fixed; right: 20px; top: 200px; z-index: 9998;
            background: #7c3aed; color: #fff; border: none; border-radius: 50%;
            width: 52px; height: 52px; cursor: pointer; font-size: 22px;
            box-shadow: 0 4px 15px rgba(0,0,0,.4); transition: all 0.2s;
        `;
        
        fileBtn.addEventListener('click', () => {
            showFileManager();
        });
        
        document.body.appendChild(fileBtn);
        console.log('[SaaS Bridge ST] File manager button injected');
    }
    
    // 显示文件管理界面
    async function showFileManager() {
        // 移除现有界面
        const existing = document.getElementById('saas-file-manager');
        if (existing) existing.remove();
        
        const modal = document.createElement('div');
        modal.id = 'saas-file-manager';
        modal.className = 'saas-st-modal';
        
        modal.innerHTML = `
            <div class="saas-st-box" style="max-width: 800px; max-height: 600px;">
                <h3 style="display: flex; justify-content: space-between; align-items: center;">
                    📁 文件管理
                    <button id="saas-upload-new" style="font-size: 14px; padding: 6px 12px;">上传文件</button>
                </h3>
                <div id="saas-files-list" style="max-height: 400px; overflow-y: auto; margin: 16px 0;">
                    <div style="text-align: center; padding: 20px; color: #9ca3af;">加载中...</div>
                </div>
                <button onclick="this.closest('.saas-st-modal').remove()" 
                        style="background: #6b7280;">关闭</button>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // 点击背景关闭
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
        
        // 绑定上传按钮
        document.getElementById('saas-upload-new').onclick = () => {
            const uploadInterface = document.getElementById('saas-upload-interface') || createUploadInterface();
            uploadInterface.style.display = 'block';
        };
        
        // 加载文件列表
        try {
            const assets = await getAssets();
            const listDiv = document.getElementById('saas-files-list');
            
            if (assets.length === 0) {
                listDiv.innerHTML = '<div style="text-align: center; padding: 20px; color: #9ca3af;">暂无文件</div>';
            } else {
                listDiv.innerHTML = assets.map(asset => `
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; border-bottom: 1px solid #374151;">
                        <div>
                            <div style="font-weight: 500;">${asset.original_name}</div>
                            <div style="font-size: 12px; color: #9ca3af;">
                                ${asset.asset_type} • ${(asset.file_size / 1024).toFixed(1)} KB • 
                                ${new Date(asset.created_at).toLocaleDateString()}
                            </div>
                        </div>
                        <div style="display: flex; gap: 8px;">
                            <button onclick="window.open('${OPENAI_BASE}/api/assets/${asset.id}/download', '_blank')" 
                                    style="background: #059669; padding: 4px 8px; font-size: 12px;">下载</button>
                            <button onclick="deleteAssetFromManager('${asset.id}')" 
                                    style="background: #dc2626; padding: 4px 8px; font-size: 12px;">删除</button>
                        </div>
                    </div>
                `).join('');
            }
            
        } catch (e) {
            document.getElementById('saas-files-list').innerHTML = 
                '<div style="text-align: center; padding: 20px; color: #ef4444;">加载失败</div>';
        }
    }
    
    // 从管理界面删除文件
    window.deleteAssetFromManager = async (assetId) => {
        if (confirm('确定要删除这个文件吗？')) {
            try {
                await deleteAsset(assetId);
                // 重新加载文件管理界面
                showFileManager();
            } catch (e) {
                alert('删除失败: ' + e.message);
            }
        }
    };

    // 初始化函数
    function initialize() {        console.log('[SaaS Bridge ST] Initializing...');
        
        // 注入样式
        injectStyles();
        
        // 捕获 URL 中的 token
        const tokenCaptured = captureTokenFromURL();
          // 注入按钮
        injectBellButton();
        injectLogoutButton();
        injectSyncButton();
        injectFileManagerButton();
        injectFileManagerButton();
          // 暴露全局函数
        window.__sbShowAnnouncement = () => showAnnouncement(true);
        window.__saasShowAnnouncement = () => showAnnouncement(true);
        window.__saasLogout = () => document.getElementById('saas-st-logout')?.click();
        window.__saasSyncCharacters = () => syncCharacters();
        window.__saasSyncWorlds = () => syncWorlds();
        window.__saasFullSync = async () => {
            await syncCharacters();
            await syncWorlds();
        };
        window.__saasShowFileManager = () => showFileManager();
        window.__saasUploadFile = () => {
            const uploadInterface = document.getElementById('saas-upload-interface') || createUploadInterface();
            uploadInterface.style.display = 'block';
        };
        
        console.log('[SaaS Bridge ST] Global functions exposed');
        
        // 检查JWT并执行初始化任务
        const jwt = localStorage.getItem(JWT_KEY);
        if (jwt) {
            // 自动显示公告（如果不是刚捕获的token）
            if (!tokenCaptured) {
                setTimeout(() => showAnnouncement(false), 2000);
            }
            
            // 启动角色和世界变化监听器
            setTimeout(() => {
                watchCharacterChanges();
                //watchWorldChanges();
            }, 3000);
            
            // 执行初始同步（延迟执行，确保SillyTavern完全加载）
            setTimeout(async () => {
                console.log('[SaaS Bridge ST] Starting initial sync...');
                try {
                    await configureSTAPI();
                    await syncCloudSettings();
                    await syncSnapshots();
                    await detectAccountSwitch();
                    await syncCharacters();
                    await syncWorlds();
                    console.log('[SaaS Bridge ST] Initial sync completed');
                } catch (e) {
                    console.warn('[SaaS Bridge ST] Initial sync failed:', e);
                }
            }, 5000);
            
            // 设置定期同步和token刷新
            syncInterval = setInterval(async () => {
                await syncCharacters();
                await syncWorlds();
                await checkSubscriptionStatus();
            }, 300000); // 每5分钟同步一次
            
            refreshInterval = setInterval(refreshToken, 1800000); // 每30分钟刷新token
        }
        
        console.log('[SaaS Bridge ST] Initialization completed');
    }
    
    // 立即暴露函数，确保随时可用
    window.__sbShowAnnouncement = () => {
        if (showAnnouncementFunc) {
            showAnnouncementFunc(true);
        } else {
            console.warn('[SaaS Bridge ST] Function not ready yet');
        }
    };
    
    // 多种初始化方式，确保扩展能加载
    console.log('[SaaS Bridge ST] Setting up initialization...');
    
    // 方式1: 立即初始化（如果 DOM 已就绪）
    if (document.readyState === 'complete') {
        setTimeout(initialize, 100);
    }
    
    // 方式2: DOM 就绪时初始化
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(initialize, 500);
        });
    } else {
        setTimeout(initialize, 300);
    }
    
    // 方式3: 页面完全加载后初始化
    window.addEventListener('load', () => {
        setTimeout(initialize, 1000);
    });
    
    // 方式4: 延迟初始化（兜底）
    setTimeout(() => {
        if (!document.getElementById('saas-st-bell')) {
            console.log('[SaaS Bridge ST] Fallback initialization');
            initialize();
        }    }, 3000);
    
})();

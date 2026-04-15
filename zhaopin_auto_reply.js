// @ts-nocheck
// ==UserScript==
// @name         智联招聘智能助手
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  智联招聘自动化招聘助手,支持简历筛选、LLM分析和自动打招呼
// @author       Your Name
// @match        https://rd6.zhaopin.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @connect      dashscope.aliyuncs.com
// @connect      *
// ==/UserScript==

(function () {
    'use strict';

    // ====================  配置常量 ====================
    const CONFIG_KEY = 'zhaopin_assistant_config';
    const TEMPLATES_KEY = 'zhaopin_assistant_templates';
    const DEFAULT_CONFIG = {
        jobRequirements: '',
        filters: {
            education: '不限',
            experience: '不限',
            ageMin: 18,
            ageMax: 65
        },
        operation: {
            interval: 3000,
            maxCount: 50
        },
        llmConfig: {
            model: 'custom',
            apiKey: '',
            customModelName: '',
            customApiUrl: ''
        },
        greeting: {
            enabled: false,
            maxCount: 100
        },
        replyPhrases: [
            { title: "打招呼", content: "您好，看了您的简历感觉很合适，方便聊聊吗？" },
            { title: "索要简历", content: "您好，我们公司正在招该岗位，感兴趣可以发份简历来看看吗？" },
            { title: "意向确认", content: "您好，对我们的职位感兴趣吗？期待您的回复。" }
        ],
        manualReview: true // 默认开启人工审核
    };

    // ==================== CSS样式 ====================
    const CSS_STYLES = `
        .zhaopin-assistant-panel {
            position: fixed;
            top: 100px;
            right: 20px;
            width: 320px;
            background: white;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 9999;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            font-size: 14px;
            color: #333;
            transition: all 0.3s ease;
        }
        
        /* 常用语样式 */
        .zhaopin-phrases-list {
            max-height: 200px;
            overflow-y: auto;
            border: 1px solid #eee;
            border-radius: 4px;
            margin-bottom: 10px;
            background: #f9f9f9;
        }
        
        .zhaopin-phrase-item {
            padding: 8px;
            border-bottom: 1px solid #eee;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: white;
        }
        
        .zhaopin-phrase-item:last-child {
            border-bottom: none;
        }
        
        .zhaopin-phrase-text {
            flex: 1;
            margin-right: 10px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            cursor: pointer;
        }
        
        .zhaopin-phrase-delete {
            color: #ff4d4f;
            cursor: pointer;
            font-size: 12px;
            padding: 2px 5px;
        }
        
        .zhaopin-phrase-delete:hover {
            background: #fff1f0;
            border-radius: 4px;
        }
        
        .zhaopin-phrase-add {
            display: flex;
            gap: 5px;
            margin-top: 5px;
        }
        
        .zhaopin-phrase-input {
            flex: 1;
            padding: 5px;
            border: 1px solid #d9d9d9;
            border-radius: 4px;
        }

        .zhaopin-assistant-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 16px 20px;
            border-radius: 8px 8px 0 0;
            cursor: move;
            display: flex;
            justify-content: space-between;
            align-items: center;
            user-select: none;
        }

        .zhaopin-assistant-header h3 {
            margin: 0;
            font-size: 16px;
            font-weight: 600;
        }

        .zhaopin-assistant-toggle {
            background: rgba(255,255,255,0.2);
            border: none;
            color: white;
            width: 28px;
            height: 28px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 18px;
            line-height: 1;
            transition: background 0.2s;
        }

        .zhaopin-assistant-toggle:hover {
            background: rgba(255,255,255,0.3);
        }

        .zhaopin-assistant-body {
            max-height: 600px;
            overflow-y: auto;
            padding: 20px;
        }

        .zhaopin-assistant-body.collapsed {
            display: none;
        }

        .zhaopin-form-group {
            margin-bottom: 16px;
        }

        .zhaopin-form-group label {
            display: block;
            margin-bottom: 6px;
            font-size: 13px;
            font-weight: 500;
            color: #374151;
        }

        .zhaopin-form-group input[type="text"],
        .zhaopin-form-group input[type="password"],
        .zhaopin-form-group input[type="number"],
        .zhaopin-form-group textarea,
        .zhaopin-form-group select {
            width: 100%;
            padding: 8px 12px;
            border: 1px solid #d1d5db;
            border-radius: 6px;
            font-size: 13px;
            box-sizing: border-box;
            transition: border-color 0.2s;
        }

        .zhaopin-form-group input:focus,
        .zhaopin-form-group textarea:focus,
        .zhaopin-form-group select:focus {
            outline: none;
            border-color: #667eea;
        }

        .zhaopin-form-group textarea {
            min-height: 80px;
            resize: vertical;
            font-family: inherit;
        }

        .zhaopin-section {
            margin-bottom: 20px;
            padding-bottom: 20px;
            border-bottom: 1px solid #e5e7eb;
        }

        .zhaopin-section:last-child {
            border-bottom: none;
            margin-bottom: 0;
            padding-bottom: 0;
        }

        .zhaopin-section-title {
            font-size: 14px;
            font-weight: 600;
            color: #1f2937;
            margin-bottom: 12px;
            display: flex;
            align-items: center;
        }

        .zhaopin-section-title::before {
            content: '';
            width: 3px;
            height: 14px;
            background: #667eea;
            margin-right: 8px;
            border-radius: 2px;
        }

        .zhaopin-inline-group {
            display: flex;
            gap: 10px;
        }

        .zhaopin-inline-group .zhaopin-form-group {
            flex: 1;
        }

        .zhaopin-btn {
            padding: 10px 20px;
            border: none;
            border-radius: 6px;
            font-size: 14px;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.2s;
            width: 100%;
        }

        .zhaopin-btn-primary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }

        .zhaopin-btn-primary:hover {
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        .zhaopin-btn-success {
            background: #10b981;
            color: white;
        }

        .zhaopin-btn-success:hover {
            background: #059669;
        }

        .zhaopin-btn-danger {
            background: #ef4444;
            color: white;
        }

        .zhaopin-btn-danger:hover {
            background: #dc2626;
        }

        .zhaopin-btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
            transform: none !important;
        }

        .zhaopin-log-area {
            background: #f9fafb;
            border: 1px solid #e5e7eb;
            border-radius: 6px;
            padding: 12px;
            max-height: 200px;
            overflow-y: auto;
            font-size: 12px;
            font-family: 'Courier New', monospace;
        }

        .zhaopin-log-item {
            margin-bottom: 4px;
            line-height: 1.5;
        }

        .zhaopin-log-item.success {
            color: #059669;
        }

        .zhaopin-log-item.error {
            color: #dc2626;
        }

        .zhaopin-log-item.info {
            color: #3b82f6;
        }

        .zhaopin-log-item.warning {
            color: #f59e0b;
        }

        .zhaopin-status {
            padding: 8px 12px;
            background: #f3f4f6;
            border-radius: 6px;
            font-size: 13px;
            margin-bottom: 12px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .zhaopin-status-running {
            background: #dbeafe;
            color: #1e40af;
        }

        .zhaopin-stats {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            margin-bottom: 12px;
        }

        .zhaopin-stat-item {
            background: #f9fafb;
            padding: 8px;
            border-radius: 6px;
            text-align: center;
        }

        .zhaopin-stat-label {
            font-size: 11px;
            color: #6b7280;
            margin-bottom: 4px;
        }

        .zhaopin-stat-value {
            font-size: 18px;
            font-weight: 600;
            color: #1f2937;
        }

        /* 滚动条样式 */
        .zhaopin-assistant-body::-webkit-scrollbar,
        .zhaopin-log-area::-webkit-scrollbar {
            width: 6px;
        }

        .zhaopin-assistant-body::-webkit-scrollbar-track,
        .zhaopin-log-area::-webkit-scrollbar-track {
            background: #f1f1f1;
            border-radius: 3px;
        }

        .zhaopin-assistant-body::-webkit-scrollbar-thumb,
        .zhaopin-log-area::-webkit-scrollbar-thumb {
            background: #888;
            border-radius: 3px;
        }

        .zhaopin-assistant-body::-webkit-scrollbar-thumb:hover,
        .zhaopin-log-area::-webkit-scrollbar-thumb:hover {
            background: #555;
        }

        /* 模板管理样式 */
        .zhaopin-template-row {
            display: flex;
            gap: 8px;
            margin-bottom: 8px;
            align-items: center;
        }

        .zhaopin-template-select {
            flex: 1;
            padding: 6px 10px;
            border: 1px solid #dcdfe6;
            border-radius: 4px;
            font-size: 13px;
            background: white;
            cursor: pointer;
        }

        .zhaopin-btn-group {
            display: flex;
            gap: 6px;
            margin-top: 8px;
        }

        .zhaopin-btn-small {
            padding: 4px 12px;
            font-size: 12px;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            transition: all 0.3s;
        }

        .zhaopin-btn-primary-outline {
            background: white;
            color: #7c3aed;
            border: 1px solid #7c3aed;
        }

        .zhaopin-btn-primary-outline:hover {
            background: #7c3aed;
            color: white;
        }

        .zhaopin-btn-secondary {
            background: #e0e7ff;
            color: #5b21b6;
        }

        .zhaopin-btn-secondary:hover {
            background: #c7d2fe;
        }

        /* 模态对话框 */
        .zhaopin-modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000000;
        }

        .zhaopin-modal {
            background: white;
            border-radius: 8px;
            width: 600px;
            max-height: 80vh;
            overflow: hidden;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
        }

        .zhaopin-modal-header {
            padding: 16px 20px;
            border-bottom: 1px solid #e5e7eb;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }

        .zhaopin-modal-header h3 {
            margin: 0;
            font-size: 16px;
        }

        .zhaopin-modal-close {
            background: none;
            border: none;
            color: white;
            font-size: 24px;
            cursor: pointer;
            padding: 0;
            width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 4px;
        }

        .zhaopin-modal-close:hover {
            background: rgba(255, 255, 255, 0.2);
        }

        .zhaopin-modal-body {
            padding: 20px;
            max-height: 60vh;
            overflow-y: auto;
        }

        .zhaopin-template-list {
            list-style: none;
            padding: 0;
            margin: 0;
        }

        .zhaopin-template-item {
            padding: 12px;
            border: 1px solid #e5e7eb;
            border-radius: 6px;
            margin-bottom: 10px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            transition: all 0.2s;
        }

        .zhaopin-template-item:hover {
            border-color: #7c3aed;
            background: #f9fafb;
        }

        .zhaopin-template-info {
            flex: 1;
        }

        .zhaopin-template-name {
            font-weight: 500;
            color: #111827;
            margin-bottom: 4px;
        }

        .zhaopin-template-meta {
            font-size: 11px;
            color: #9ca3af;
        }

        .zhaopin-template-actions {
            display: flex;
            gap: 8px;
        }

        .zhaopin-template-btn {
            padding: 4px 10px;
            font-size: 12px;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            transition: all 0.2s;
        }

        .zhaopin-template-btn-edit {
            background: #dbeafe;
            color: #1e40af;
        }

        .zhaopin-template-btn-edit:hover {
            background: #bfdbfe;
        }

        .zhaopin-template-btn-delete {
            background: #fee2e2;
            color: #991b1b;
        }

        .zhaopin-template-btn-delete:hover {
            background: #fecaca;
        }

        .zhaopin-empty-state {
            text-align: center;
            padding: 40px 20px;
            color: #9ca3af;
        }

        .zhaopin-empty-state svg {
            width: 64px;
            height: 64px;
            margin-bottom: 16px;
            opacity: 0.5;
        }
    `;



    // ==================== 全局变量 ====================
    let isRunning = false;
    let processedCount = 0;
    let successCount = 0;
    let failedCount = 0;
    let greetCount = 0;
    let currentConfig = null;

    // ==================== 配置管理 ====================
    function loadConfig() {
        try {
            const saved = GM_getValue(CONFIG_KEY);
            if (saved) {
                const config = JSON.parse(saved);
                // 数据迁移：如果 replyPhrases 是字符串数组，转换为对象数组
                if (config.replyPhrases && config.replyPhrases.length > 0) {
                    config.replyPhrases = config.replyPhrases.map(phrase => {
                        if (typeof phrase === 'string') {
                            return {
                                title: phrase.length > 10 ? phrase.substring(0, 10) + '...' : phrase,
                                content: phrase,
                                createTime: Date.now()
                            };
                        }
                        // 确保都有 createTime
                        if (!phrase.createTime) phrase.createTime = Date.now();
                        return phrase;
                    });
                    saveConfig(config); // 保存迁移后的数据
                }
                return config;
            }
        } catch (e) {
            console.error('加载配置失败:', e);
        }
        return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    }

    function saveConfig(config) {
        try {
            GM_setValue(CONFIG_KEY, JSON.stringify(config));
            addLog('配置已保存', 'success');
        } catch (e) {
            console.error('保存配置失败:', e);
            addLog('保存配置失败: ' + e.message, 'error');
        }
    }

    function getConfigFromDOM() {
        try {
            return {
                jobRequirements: document.getElementById('zhaopin-job-requirements').value,
                filters: {
                    education: document.getElementById('zhaopin-education').value,
                    experience: document.getElementById('zhaopin-experience').value,
                    ageMin: parseInt(document.getElementById('zhaopin-age-min').value),
                    ageMax: parseInt(document.getElementById('zhaopin-age-max').value)
                },
                operation: {
                    interval: parseInt(document.getElementById('zhaopin-interval').value),
                    maxCount: parseInt(document.getElementById('zhaopin-max-count').value)
                },
                llmConfig: {
                    apiKey: document.getElementById('zhaopin-api-key').value,
                    model: document.getElementById('zhaopin-llm-model').value,
                    customModelName: document.getElementById('zhaopin-custom-model').value,
                    customApiUrl: document.getElementById('zhaopin-custom-url').value
                },
                greeting: {
                    enabled: document.getElementById('zhaopin-auto-greet').checked,
                    maxCount: currentConfig && currentConfig.greeting ? currentConfig.greeting.maxCount : 100
                },
                manualReview: document.getElementById('zhaopin-manual-review').checked, // Added manualReview
                replyPhrases: currentConfig && currentConfig.replyPhrases ? currentConfig.replyPhrases : DEFAULT_CONFIG.replyPhrases
            };
        } catch (e) {
            console.error('获取界面配置失败:', e);
            return null;
        }
    }

    // ==================== 常用语管理 ====================
    let currentPhraseIndex = -1; // -1表示未选中

    function renderPhrasesSelect() {
        if (!currentConfig || !currentConfig.replyPhrases) return;

        const select = document.getElementById('zhaopin-phrase-select');
        if (!select) return;

        // 保留第一项
        select.innerHTML = '<option value="">-- 选择常用语 --</option>';

        currentConfig.replyPhrases.forEach((phraseObj, index) => {
            const option = document.createElement('option');
            option.value = index;
            // 显示标题
            option.textContent = phraseObj.title || (phraseObj.content.substring(0, 10) + '...');
            select.appendChild(option);
        });

        updatePhraseButtons();
    }

    function updatePhraseButtons() {
        const updateBtn = document.getElementById('zhaopin-update-phrase');
        if (!updateBtn) return;

        if (currentPhraseIndex >= 0) {
            updateBtn.style.display = 'inline-block';
        } else {
            updateBtn.style.display = 'none';
        }
    }

    function saveNewPhrase(text) {
        if (!text || !text.trim()) return;

        const title = prompt('请输入常用语标题:', text.substring(0, 10));
        if (!title || !title.trim()) return;

        if (!currentConfig.replyPhrases) currentConfig.replyPhrases = [];

        currentConfig.replyPhrases.push({
            title: title.trim(),
            content: text.trim(),
            createTime: Date.now()
        });
        saveConfig(currentConfig);
        renderPhrasesSelect();

        // 自动选中新添加的
        const select = document.getElementById('zhaopin-phrase-select');
        select.value = currentConfig.replyPhrases.length - 1;
        currentPhraseIndex = currentConfig.replyPhrases.length - 1;
        updatePhraseButtons();

        addLog('添加常用语成功', 'success');
    }

    function updateCurrentPhrase(text) {
        if (currentPhraseIndex < 0 || !currentConfig.replyPhrases) return;

        // 更新内容，保持标题不变
        currentConfig.replyPhrases[currentPhraseIndex].content = text.trim();
        saveConfig(currentConfig);
        // renderPhrasesSelect(); // 标题没变不需要重新渲染列表，但为了保险可以刷一下

        addLog('更新常用语成功', 'success');
    }

    function removePhrase(index) {
        if (!currentConfig.replyPhrases) return;

        currentConfig.replyPhrases.splice(index, 1);
        saveConfig(currentConfig);
        renderPhrasesSelect();

        // 如果删除的是当前选中的，或者影响了当前选中的索引
        if (index === currentPhraseIndex) {
            currentPhraseIndex = -1;
            document.getElementById('zhaopin-phrase-select').value = "";
            document.getElementById('zhaopin-phrase-content').value = "";
        } else if (index < currentPhraseIndex) {
            currentPhraseIndex--;
        }
        updatePhraseButtons();
    }

    function renamePhrase(index, newTitle) {
        if (!currentConfig.replyPhrases || !currentConfig.replyPhrases[index]) return;

        currentConfig.replyPhrases[index].title = newTitle.trim();
        saveConfig(currentConfig);
        renderPhrasesSelect(); // 更新下拉框标题

        addLog('重命名常用语成功', 'success');
    }

    // 显示常用语管理弹窗 (复用模板管理弹窗的样式)
    function showPhraseManager() {
        const modal = document.createElement('div');
        modal.className = 'zhaopin-modal-overlay'; // 使用 overlay 让其居中且有背景遮罩
        modal.innerHTML = `
            <div class="zhaopin-modal">
                <div class="zhaopin-modal-header">
                    <h3>管理常用语</h3>
                    <span class="zhaopin-modal-close">&times;</span>
                </div>
                <div class="zhaopin-modal-body">
                    <ul class="zhaopin-template-list" id="zhaopin-phrase-manager-list">
                        <!-- 常用语列表 -->
                    </ul>
                    <div id="zhaopin-phrase-empty" class="zhaopin-empty-state" style="display:none">
                        没有常用语
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 渲染列表
        const list = modal.querySelector('#zhaopin-phrase-manager-list');
        const empty = modal.querySelector('#zhaopin-phrase-empty');

        function renderManagerList() {
            list.innerHTML = '';
            if (!currentConfig.replyPhrases || currentConfig.replyPhrases.length === 0) {
                empty.style.display = 'block';
                return;
            }
            empty.style.display = 'none';

            currentConfig.replyPhrases.forEach((phraseObj, index) => {
                const title = phraseObj.title || '（无标题）';
                const content = phraseObj.content || '';
                const time = phraseObj.createTime ? new Date(phraseObj.createTime).toLocaleString() : '未知时间';

                const li = document.createElement('li');
                li.className = 'zhaopin-template-item';
                li.innerHTML = `
                    <div class="zhaopin-template-info">
                        <div class="zhaopin-template-name">${title}</div>
                        <div class="zhaopin-template-meta" style="margin-bottom:4px;">${content.length > 30 ? content.substring(0, 30) + '...' : content}</div>
                        <div class="zhaopin-template-meta" style="font-size:10px;">创建时间: ${time}</div>
                    </div>
                    <div class="zhaopin-template-actions">
                        <button class="zhaopin-template-btn zhaopin-template-btn-edit" data-index="${index}">重命名</button>
                        <button class="zhaopin-template-btn zhaopin-template-btn-delete" data-index="${index}">删除</button>
                    </div>
                `;
                list.appendChild(li);
            });

            // 绑定删除事件
            modal.querySelectorAll('.zhaopin-template-btn-delete').forEach(btn => {
                btn.addEventListener('click', function () {
                    const index = parseInt(this.dataset.index);
                    if (confirm('确认删除这条常用语吗？')) {
                        removePhrase(index);
                        renderManagerList();
                    }
                });
            });

            // 绑定重命名事件
            modal.querySelectorAll('.zhaopin-template-btn-edit').forEach(btn => {
                btn.addEventListener('click', function () {
                    const index = parseInt(this.dataset.index);
                    const phrase = currentConfig.replyPhrases[index];
                    const newTitle = prompt('请输入新的标题:', phrase.title);
                    if (newTitle && newTitle.trim()) {
                        renamePhrase(index, newTitle);
                        renderManagerList();
                    }
                });
            });
        }

        renderManagerList();

        // 关闭事件
        const closeBtn = modal.querySelector('.zhaopin-modal-close');
        const closeHandler = () => document.body.removeChild(modal);
        closeBtn.onclick = closeHandler;
        modal.onclick = (e) => {
            if (e.target === modal) closeHandler();
        };
    }

    // ==================== 模板管理 ====================
    let currentTemplateId = null; // 当前选中的模板ID

    function loadTemplates() {
        try {
            const saved = GM_getValue(TEMPLATES_KEY);
            if (saved) {
                return JSON.parse(saved);
            }
        } catch (e) {
            console.error('加载模板失败:', e);
        }
        return [];
    }

    function saveTemplates(templates) {
        try {
            GM_setValue(TEMPLATES_KEY, JSON.stringify(templates));
        } catch (e) {
            console.error('保存模板失败:', e);
            throw e;
        }
    }

    function generateTemplateId() {
        return 'template_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    function createTemplate(name, content) {
        const templates = loadTemplates();

        // 检查名称是否重复
        if (templates.some(t => t.name === name)) {
            throw new Error('模板名称已存在');
        }

        const template = {
            id: generateTemplateId(),
            name: name,
            content: content,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        templates.push(template);
        saveTemplates(templates);
        addLog(`模板"${name}"已保存`, 'success');
        return template;
    }

    function updateTemplate(id, name, content) {
        const templates = loadTemplates();
        const index = templates.findIndex(t => t.id === id);

        if (index === -1) {
            throw new Error('模板不存在');
        }

        // 检查名称是否与其他模板重复
        if (templates.some((t, i) => t.name === name && i !== index)) {
            throw new Error('模板名称已存在');
        }

        templates[index].name = name;
        templates[index].content = content;
        templates[index].updatedAt = new Date().toISOString();

        saveTemplates(templates);
        addLog(`模板"${name}"已更新`, 'success');
        return templates[index];
    }

    function deleteTemplate(id) {
        const templates = loadTemplates();
        const index = templates.findIndex(t => t.id === id);

        if (index === -1) {
            throw new Error('模板不存在');
        }

        const templateName = templates[index].name;
        templates.splice(index, 1);
        saveTemplates(templates);
        addLog(`模板"${templateName}"已删除`, 'success');

        // 如果删除的是当前选中的模板，清空选中状态
        if (currentTemplateId === id) {
            currentTemplateId = null;
        }
    }

    function getTemplateById(id) {
        const templates = loadTemplates();
        return templates.find(t => t.id === id);
    }

    function updateTemplateSelect() {
        const select = document.getElementById('zhaopin-template-select');
        if (!select) return;

        const templates = loadTemplates();
        const currentValue = select.value;

        // 清空现有选项
        select.innerHTML = '<option value="">-- 选择模板 --</option>';

        // 添加模板选项
        templates.forEach(template => {
            const option = document.createElement('option');
            option.value = template.id;
            option.textContent = template.name;
            select.appendChild(option);
        });

        // 恢复之前的选中值（如果还存在）
        if (currentValue && templates.some(t => t.id === currentValue)) {
            select.value = currentValue;
        }

        // 更新按钮状态
        updateTemplateButtons();
    }

    function updateTemplateButtons() {
        const updateBtn = document.getElementById('zhaopin-update-template');
        if (updateBtn) {
            updateBtn.style.display = currentTemplateId ? 'inline-block' : 'none';
        }
    }

    // ==================== UI创建 ====================
    function createControlPanel() {
        // 添加样式
        const style = document.createElement('style');
        style.textContent = CSS_STYLES;
        document.head.appendChild(style);

        // 创建面板
        const panel = document.createElement('div');
        panel.className = 'zhaopin-assistant-panel';
        panel.innerHTML = `
            <div class="zhaopin-assistant-header">
                <h3>智联招聘智能助手</h3>
                <button class="zhaopin-assistant-toggle">−</button>
            </div>
            <div class="zhaopin-assistant-body">


                <!-- 招聘要求 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">招聘要求</div>

                    <!-- 模板选择 -->
                    <div class="zhaopin-template-row">
                        <select id="zhaopin-template-select" class="zhaopin-template-select">
                            <option value="">-- 选择模板 --</option>
                        </select>
                        <button class="zhaopin-btn-small zhaopin-btn-secondary" id="zhaopin-manage-templates">
                            管理
                        </button>
                    </div>

                    <div class="zhaopin-form-group">
                        <label>职位要求描述:</label>
                        <textarea id="zhaopin-job-requirements" placeholder="请详细描述职位要求,例如:&#10;- 3年以上视频剪辑经验&#10;- 熟练使用PR、AE等软件&#10;- 有短视频制作经验优先"></textarea>
                    </div>

                    <!-- 模板操作按钮 -->
                    <div class="zhaopin-btn-group">
                        <button class="zhaopin-btn-small zhaopin-btn-primary-outline" id="zhaopin-save-template">
                            保存为新模板
                        </button>
                        <button class="zhaopin-btn-small zhaopin-btn-secondary" id="zhaopin-update-template" style="display:none;">
                            更新当前模板
                        </button>
                    </div>
                </div>

                <!-- 筛选条件 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">筛选条件</div>
                    <div class="zhaopin-form-group">
                        <label>最低学历:</label>
                        <select id="zhaopin-education">
                            <option value="不限">不限</option>
                            <option value="初中">初中</option>
                            <option value="高中">高中</option>
                            <option value="中专">中专</option>
                            <option value="大专">大专</option>
                            <option value="本科">本科</option>
                            <option value="硕士">硕士</option>
                            <option value="博士">博士</option>
                        </select>
                    </div>
                    <div class="zhaopin-form-group">
                        <label>最低工作经验:</label>
                        <select id="zhaopin-experience">
                            <option value="不限">不限</option>
                            <option value="应届生">应届生</option>
                            <option value="1年">1年</option>
                            <option value="2年">2年</option>
                            <option value="3年">3年</option>
                            <option value="5年">5年</option>
                            <option value="10年">10年</option>
                        </select>
                    </div>
                    <div class="zhaopin-inline-group">
                        <div class="zhaopin-form-group">
                            <label>最小年龄:</label>
                            <input type="number" id="zhaopin-age-min" min="18" max="65" value="18">
                        </div>
                        <div class="zhaopin-form-group">
                            <label>最大年龄:</label>
                            <input type="number" id="zhaopin-age-max" min="18" max="65" value="65">
                        </div>
                    </div>
                </div>

                <!-- 操作设置 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">操作设置</div>
                    <div class="zhaopin-form-group">
                        <label>操作间隔(毫秒):</label>
                        <input type="number" id="zhaopin-interval" min="1000" step="500" value="3000">
                    </div>
                    <div class="zhaopin-form-group">
                        <label title="设置本次运行最多让LLM阅读分析多少份简历，防止API费用超支">最大 LLM 分析人数 (防烧钱):</label>
                        <input type="number" id="zhaopin-max-count" min="1" value="50">
                    </div>
                </div>

                <!-- 打招呼设置 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">自动打招呼设置</div>
                    <div class="zhaopin-checkbox-wrapper">
                        <input type="checkbox" id="zhaopin-auto-greet">
                        <label for="zhaopin-auto-greet">启用自动打招呼</label>
                    </div>
                </div>

                <!-- 常用语设置 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">常用语设置</div>
                    
                    <div class="zhaopin-checkbox-wrapper" style="margin-bottom:10px;">
                        <input type="checkbox" id="zhaopin-manual-review" checked>
                        <label for="zhaopin-manual-review" title="开启后，AI只会填充回复内容到输入框，需要人工确认点击发送">启用人工审核 (不直接发送)</label>
                    </div>

                    <!-- 常用语选择 -->
                    <div class="zhaopin-template-row">
                        <select id="zhaopin-phrase-select" class="zhaopin-template-select">
                            <option value="">-- 选择常用语 --</option>
                        </select>
                        <button class="zhaopin-btn-small zhaopin-btn-secondary" id="zhaopin-manage-phrases">
                            管理
                        </button>
                    </div>

                    <!-- 内容编辑 -->
                    <div class="zhaopin-form-group">
                        <textarea id="zhaopin-phrase-content" placeholder="输入或选择常用语..." style="height: 60px; min-height: 60px;"></textarea>
                    </div>

                    <!-- 操作按钮 -->
                    <div class="zhaopin-btn-group">
                        <button class="zhaopin-btn-small zhaopin-btn-primary-outline" id="zhaopin-save-phrase">
                            保存为新常用语
                        </button>
                        <button class="zhaopin-btn-small zhaopin-btn-secondary" id="zhaopin-update-phrase" style="display:none;">
                            更新当前常用语
                        </button>
                    </div>
                </div>

                <!-- LLM配置 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">LLM配置</div>
                    <div class="zhaopin-form-group">
                        <label>API Key:</label>
                        <input type="password" id="zhaopin-api-key" placeholder="请输入API Key">
                    </div>
                    <div class="zhaopin-form-group">
                        <label>模型选择:</label>
                        <select id="zhaopin-llm-model">
                            <option value="qwen-plus">通义千问Plus</option>
                            <option value="qwen-turbo">通义千问Turbo</option>
                            <option value="qwen-max">通义千问Max</option>
                            <option value="custom">自定义</option>
                        </select>
                    </div>
                    <div class="zhaopin-form-group" id="zhaopin-custom-model-group" style="display:block;">
                        <label>自定义模型名称:</label>
                        <input type="text" id="zhaopin-custom-model" placeholder="例如: deepseek-chat">
                    </div>
                    <div class="zhaopin-form-group" id="zhaopin-custom-url-group" style="display:block;">
                        <label>自定义API地址:</label>
                        <input type="text" id="zhaopin-custom-url" placeholder="例如: https://api.deepseek.com/chat/completions">
                    </div>
                    <button class="zhaopin-btn zhaopin-btn-primary" id="zhaopin-test-llm" style="margin-top:8px;">
                        测试LLM配置
                    </button>
                </div>

                <!-- 控制按钮 -->
                <div class="zhaopin-section">
                    <button class="zhaopin-btn zhaopin-btn-primary" id="zhaopin-save-config" style="margin-bottom:8px;">
                        保存配置
                    </button>
                    <button class="zhaopin-btn zhaopin-btn-success" id="zhaopin-start">
                        开始自动操作
                    </button>
                    <button class="zhaopin-btn zhaopin-btn-danger" id="zhaopin-stop" style="display:none;margin-top:8px;">
                        停止操作
                    </button>
                    <button class="zhaopin-btn zhaopin-btn-secondary" id="zhaopin-export-csv" style="margin-top:8px;">
                        手动导出数据
                    </button>
                </div>

                <!-- 运行状态 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">运行状态</div>
                    <div class="zhaopin-status" id="zhaopin-status">
                        状态: 就绪
                    </div>
                    <div class="zhaopin-stats">
                        <div class="zhaopin-stat-item">
                            <div class="zhaopin-stat-label">已处理</div>
                            <div class="zhaopin-stat-value" id="zhaopin-processed">0</div>
                        </div>
                        <div class="zhaopin-stat-item">
                            <div class="zhaopin-stat-label">成功</div>
                            <div class="zhaopin-stat-value" id="zhaopin-success">0</div>
                        </div>
                        <div class="zhaopin-stat-item">
                            <div class="zhaopin-stat-label">失败</div>
                            <div class="zhaopin-stat-value" id="zhaopin-failed">0</div>
                        </div>
                        <div class="zhaopin-stat-item">
                            <div class="zhaopin-stat-label">已打招呼</div>
                            <div class="zhaopin-stat-value" id="zhaopin-greet-count">0</div>
                        </div>
                    </div>
                </div>

                <!-- 日志 -->
                <div class="zhaopin-section">
                    <div class="zhaopin-section-title">操作日志</div>
                    <div class="zhaopin-log-area" id="zhaopin-logs"></div>
                </div>
            </div>
        `;

        document.body.appendChild(panel);

        // 加载配置
        const config = loadConfig();
        currentConfig = config;

        // 填充表单
        document.getElementById('zhaopin-api-key').value = config.llmConfig.apiKey || '';
        document.getElementById('zhaopin-job-requirements').value = config.jobRequirements || '';
        document.getElementById('zhaopin-education').value = config.filters.education;
        document.getElementById('zhaopin-experience').value = config.filters.experience;
        document.getElementById('zhaopin-age-min').value = config.filters.ageMin;
        document.getElementById('zhaopin-age-max').value = config.filters.ageMax;
        document.getElementById('zhaopin-interval').value = config.operation.interval;
        document.getElementById('zhaopin-max-count').value = config.operation.maxCount;
        document.getElementById('zhaopin-llm-model').value = config.llmConfig.model;
        document.getElementById('zhaopin-custom-model').value = config.llmConfig.customModelName || '';
        document.getElementById('zhaopin-custom-url').value = config.llmConfig.customApiUrl || '';

        // 打招呼配置
        if (config.greeting) {
            document.getElementById('zhaopin-auto-greet').checked = config.greeting.enabled;
        } else {
            // 兼容旧配置
            document.getElementById('zhaopin-auto-greet').checked = false;
        }

        // 人工审核配置
        const manualReviewCheckbox = document.getElementById('zhaopin-manual-review');
        if (manualReviewCheckbox) {
            manualReviewCheckbox.checked = config.manualReview !== false; // 默认为true
        }


        // 根据model值显示/隐藏自定义字段
        const isCustom = config.llmConfig.model === 'custom';
        document.getElementById('zhaopin-custom-model-group').style.display = isCustom ? 'block' : 'none';
        document.getElementById('zhaopin-custom-url-group').style.display = isCustom ? 'block' : 'none';


        // 初始化模板选择框
        updateTemplateSelect();

        // 渲染常用语下拉框
        renderPhrasesSelect();

        // 绑定事件
        setupEventListeners();
        makePanelDraggable(panel);

        addLog('智联招聘智能助手已启动', 'success');
    }

    // ==================== 事件监听 ====================
    function setupEventListeners() {
        // 折叠/展开
        document.querySelector('.zhaopin-assistant-toggle').addEventListener('click', function () {
            const body = document.querySelector('.zhaopin-assistant-body');
            body.classList.toggle('collapsed');
            this.textContent = body.classList.contains('collapsed') ? '+' : '−';
        });

        // LLM模型切换
        document.getElementById('zhaopin-llm-model').addEventListener('change', function () {
            const isCustom = this.value === 'custom';
            document.getElementById('zhaopin-custom-model-group').style.display = isCustom ? 'block' : 'none';
            document.getElementById('zhaopin-custom-url-group').style.display = isCustom ? 'block' : 'none';
        });

        // 保存配置
        document.getElementById('zhaopin-save-config').addEventListener('click', function () {
            const config = getConfigFromDOM();
            if (config) {
                currentConfig = config;
                saveConfig(config);
            }
        });

        // 模板选择
        document.getElementById('zhaopin-template-select').addEventListener('change', function () {
            const templateId = this.value;
            if (!templateId) {
                currentTemplateId = null;
                updateTemplateButtons();
                return;
            }

            const template = getTemplateById(templateId);
            if (template) {
                document.getElementById('zhaopin-job-requirements').value = template.content;
                currentTemplateId = templateId;
                updateTemplateButtons();
                addLog(`已应用模板"${template.name}"`, 'info');
            }
        });

        // 保存为新模板
        document.getElementById('zhaopin-save-template').addEventListener('click', function () {
            const content = document.getElementById('zhaopin-job-requirements').value.trim();
            if (!content) {
                alert('请先填写招聘要求内容！');
                return;
            }

            const name = prompt('请输入模板名称:');
            if (!name || !name.trim()) {
                return;
            }

            try {
                createTemplate(name.trim(), content);
                updateTemplateSelect();
                alert(`模板"${name}"保存成功！`);
            } catch (error) {
                alert('保存失败: ' + error.message);
                addLog('保存模板失败: ' + error.message, 'error');
            }
        });

        // 更新当前模板
        document.getElementById('zhaopin-update-template').addEventListener('click', function () {
            if (!currentTemplateId) return;

            const template = getTemplateById(currentTemplateId);
            if (!template) {
                alert('模板不存在！');
                return;
            }

            const confirmed = confirm(`确认要更新模板"${template.name}"吗？`);
            if (!confirmed) return;

            const content = document.getElementById('zhaopin-job-requirements').value.trim();
            try {
                updateTemplate(currentTemplateId, template.name, content);
                updateTemplateSelect();
                alert(`模板"${template.name}"更新成功！`);
            } catch (error) {
                alert('更新失败: ' + error.message);
                addLog('更新模板失败: ' + error.message, 'error');
            }
        });

        // 管理模板
        document.getElementById('zhaopin-manage-templates').addEventListener('click', showTemplateManager);


        // 测试LLM
        document.getElementById('zhaopin-test-llm').addEventListener('click', testLLMConfig);

        // ==================== 常用语事件绑定 ====================
        // 常用语选择
        document.getElementById('zhaopin-phrase-select').addEventListener('change', function () {
            const index = this.value;
            if (index === "") {
                currentPhraseIndex = -1;
                document.getElementById('zhaopin-phrase-content').value = "";
                updatePhraseButtons();
                return;
            }

            const idx = parseInt(index);
            if (currentConfig.replyPhrases && currentConfig.replyPhrases[idx]) {
                document.getElementById('zhaopin-phrase-content').value = currentConfig.replyPhrases[idx].content;
                currentPhraseIndex = idx;
                updatePhraseButtons();
            }
        });

        // 保存新常用语
        document.getElementById('zhaopin-save-phrase').addEventListener('click', function () {
            const content = document.getElementById('zhaopin-phrase-content').value;
            saveNewPhrase(content);
        });

        // 更新当前常用语
        document.getElementById('zhaopin-update-phrase').addEventListener('click', function () {
            const content = document.getElementById('zhaopin-phrase-content').value;
            if (confirm('确认更新当前选中常用语吗？')) {
                updateCurrentPhrase(content);
            }
        });

        // 管理常用语
        document.getElementById('zhaopin-manage-phrases').addEventListener('click', showPhraseManager);


        // 调试：分析页面结构
        const debugBtn = document.createElement('button');
        debugBtn.textContent = '🕵️ 分析页面结构';
        debugBtn.className = 'zhaopin-btn zhaopin-btn-secondary';
        debugBtn.style.marginTop = '10px';
        debugBtn.onclick = analyzePageStructure;
        document.querySelector('.zhaopin-section:last-child').appendChild(debugBtn);

        // 开始/停止
        document.getElementById('zhaopin-start').addEventListener('click', () => {
            // 根据页面类型调用不同的处理函数
            if (isInteractionPage()) {
                startInteractionScan();
            } else if (isRecommendPage()) {
                startAutoProcess();
            } else {
                addLog('当前页面不支持自动操作', 'error');
            }
        });
        document.getElementById('zhaopin-stop').addEventListener('click', stopAutoProcess);
        document.getElementById('zhaopin-export-csv').addEventListener('click', exportToCSV);
    }

    // ==================== 拖拽功能 ====================
    function makePanelDraggable(panel) {
        const header = panel.querySelector('.zhaopin-assistant-header');
        let isDragging = false;
        let currentX;
        let currentY;
        let initialX;
        let initialY;

        header.addEventListener('mousedown', dragStart);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', dragEnd);

        function dragStart(e) {
            if (e.target.classList.contains('zhaopin-assistant-toggle')) return;

            initialX = e.clientX - panel.offsetLeft;
            initialY = e.clientY - panel.offsetTop;
            isDragging = true;
        }

        function drag(e) {
            if (!isDragging) return;
            e.preventDefault();

            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;

            panel.style.left = currentX + 'px';
            panel.style.top = currentY + 'px';
            panel.style.right = 'auto';
        }

        function dragEnd() {
            isDragging = false;
        }
    }

    // ==================== 日志功能 ====================
    function addLog(message, type = 'info') {
        const logsContainer = document.getElementById('zhaopin-logs');
        if (!logsContainer) return;

        const logItem = document.createElement('div');
        logItem.className = `zhaopin-log-item ${type}`;
        const time = new Date().toLocaleTimeString('zh-CN');
        logItem.textContent = `[${time}] ${message}`;

        logsContainer.appendChild(logItem);
        logsContainer.scrollTop = logsContainer.scrollHeight;

        // 限制日志数量
        while (logsContainer.children.length > 100) {
            logsContainer.removeChild(logsContainer.firstChild);
        }
    }

    function updateStatus(text, isRunning = false) {
        const statusEl = document.getElementById('zhaopin-status');
        if (statusEl) {
            statusEl.textContent = '状态: ' + text;
            if (isRunning) {
                statusEl.classList.add('zhaopin-status-running');
            } else {
                statusEl.classList.remove('zhaopin-status-running');
            }
        }
    }

    function updateStats() {
        document.getElementById('zhaopin-processed').textContent = processedCount;
        document.getElementById('zhaopin-success').textContent = successCount;
        document.getElementById('zhaopin-failed').textContent = failedCount;
        const greetEl = document.getElementById('zhaopin-greet-count');
        if (greetEl) greetEl.textContent = greetCount;
    }

    // ==================== 模板管理对话框 ====================
    function showTemplateManager() {
        const templates = loadTemplates();

        // 创建模态对话框
        const overlay = document.createElement('div');
        overlay.className = 'zhaopin-modal-overlay';

        let templateListHTML;
        if (templates.length === 0) {
            templateListHTML = `
                <div class="zhaopin-empty-state">
                    <div style="font-size: 48px; margin-bottom: 16px;">📝</div>
                    <p>暂无保存的模板</p>
                    <p style="font-size: 12px; margin-top: 8px;">点击"保存为新模板"来创建您的第一个模板</p>
                </div>
            `;
        } else {
            templateListHTML = '<ul class="zhaopin-template-list">';
            templates.forEach(template => {
                const createdDate = new Date(template.createdAt).toLocaleString('zh-CN');
                const updatedDate = new Date(template.updatedAt).toLocaleString('zh-CN');
                const isUpdated = template.createdAt !== template.updatedAt;

                templateListHTML += `
                    <li class="zhaopin-template-item" data-id="${template.id}">
                        <div class="zhaopin-template-info">
                            <div class="zhaopin-template-name">${template.name}</div>
                            <div class="zhaopin-template-meta">
                                创建时间: ${createdDate}
                                ${isUpdated ? `<br>更新时间: ${updatedDate}` : ''}
                            </div>
                        </div>
                        <div class="zhaopin-template-actions">
                            <button class="zhaopin-template-btn zhaopin-template-btn-edit" data-action="rename" data-id="${template.id}">
                                重命名
                            </button>
                            <button class="zhaopin-template-btn zhaopin-template-btn-delete" data-action="delete" data-id="${template.id}">
                                删除
                            </button>
                        </div>
                    </li>
                `;
            });
            templateListHTML += '</ul>';
        }

        overlay.innerHTML = `
            <div class="zhaopin-modal">
                <div class="zhaopin-modal-header">
                    <h3>模板管理</h3>
                    <button class="zhaopin-modal-close">&times;</button>
                </div>
                <div class="zhaopin-modal-body">
                    ${templateListHTML}
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        // 关闭按钮事件
        overlay.querySelector('.zhaopin-modal-close').addEventListener('click', () => {
            document.body.removeChild(overlay);
        });

        // 点击overlay背景关闭
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                document.body.removeChild(overlay);
            }
        });

        // 模板操作事件
        overlay.querySelectorAll('[data-action]').forEach(btn => {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                const action = this.dataset.action;
                const templateId = this.dataset.id;

                if (action === 'rename') {
                    handleRenameTemplate(templateId, overlay);
                } else if (action === 'delete') {
                    handleDeleteTemplate(templateId, overlay);
                }
            });
        });
    }

    function handleRenameTemplate(templateId, overlay) {
        const template = getTemplateById(templateId);
        if (!template) {
            alert('模板不存在！');
            return;
        }

        const newName = prompt('请输入新的模板名称:', template.name);
        if (!newName || !newName.trim()) {
            return;
        }

        if (newName.trim() === template.name) {
            return;
        }

        try {
            updateTemplate(templateId, newName.trim(), template.content);
            updateTemplateSelect();
            // 刷新对话框
            document.body.removeChild(overlay);
            showTemplateManager();
        } catch (error) {
            alert('重命名失败: ' + error.message);
            addLog('重命名模板失败: ' + error.message, 'error');
        }
    }

    function handleDeleteTemplate(templateId, overlay) {
        const template = getTemplateById(templateId);
        if (!template) {
            alert('模板不存在！');
            return;
        }

        const confirmed = confirm(`确认要删除模板"${template.name}"吗？\n此操作无法撤销。`);
        if (!confirmed) return;

        try {
            deleteTemplate(templateId);
            updateTemplateSelect();
            // 刷新对话框
            document.body.removeChild(overlay);
            showTemplateManager();
        } catch (error) {
            alert('删除失败: ' + error.message);
            addLog('删除模板失败: ' + error.message, 'error');
        }
    }


    // ==================== LLM配置测试 ====================
    async function testLLMConfig() {
        addLog('正在测试LLM配置...', 'info');

        // 获取当前配置
        const apiKey = document.getElementById('zhaopin-api-key').value;
        const model = document.getElementById('zhaopin-llm-model').value;
        const customModelName = document.getElementById('zhaopin-custom-model').value;
        const customApiUrl = document.getElementById('zhaopin-custom-url').value;

        // 验证必填项
        if (!apiKey) {
            alert('❌ 测试失败\n\n请先填写API Key！');
            addLog('测试失败：缺少API Key', 'error');
            return;
        }

        if (model === 'custom' && !customModelName) {
            alert('❌ 测试失败\n\n请填写自定义模型名称！');
            addLog('测试失败：缺少自定义模型名称', 'error');
            return;
        }

        if (model === 'custom' && !customApiUrl) {
            alert('❌ 测试失败\n\n请填写自定义API地址！');
            addLog('测试失败：缺少自定义API地址', 'error');
            return;
        }

        // 确定API地址和模型
        const apiUrl = model === 'custom' ? customApiUrl : 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
        const modelName = model === 'custom' ? customModelName : model;

        // 发送测试请求
        try {
            const result = await new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'POST',
                    url: apiUrl,
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    data: JSON.stringify({
                        model: modelName,
                        messages: [{
                            role: 'user',
                            content: '你好，请回复"测试成功"'
                        }],
                        max_tokens: 50
                    }),
                    timeout: 15000,
                    onload: function (response) {
                        if (response.status >= 200 && response.status < 300) {
                            try {
                                const data = JSON.parse(response.responseText);
                                resolve({ success: true, data });
                            } catch (error) {
                                reject(new Error('响应解析失败: ' + error.message));
                            }
                        } else {
                            let errorMsg = `HTTP ${response.status}`;
                            try {
                                const errorData = JSON.parse(response.responseText);
                                errorMsg = errorData.error?.message || errorData.message || errorMsg;
                            } catch (e) {
                                errorMsg = response.responseText || errorMsg;
                            }
                            reject(new Error(errorMsg));
                        }
                    },
                    onerror: function (error) {
                        reject(new Error('网络请求失败'));
                    },
                    ontimeout: function () {
                        reject(new Error('请求超时'));
                    }
                });
            });

            // 测试成功
            const reply = result.data.choices?.[0]?.message?.content || '无响应内容';
            alert(`✅ LLM配置测试成功！\n\n模型: ${modelName}\nAPI地址: ${apiUrl}\n回复内容: ${reply.substring(0, 100)}`);
            addLog('LLM配置测试成功', 'success');

        } catch (error) {
            // 测试失败
            alert(`❌ LLM配置测试失败\n\n错误信息: ${error.message}\n\n请检查:\n1. API Key是否正确\n2. API地址是否可访问\n3. 模型名称是否正确`);
            addLog(`LLM配置测试失败: ${error.message}`, 'error');
        }
    }

    // ==================== 候选人信息提取 ====================

    // 滚动加载所有候选人
    async function loadAllCandidates() {
        addLog('开始自动滚动加载候选人...', 'info');

        let lastCount = 0;
        let currentCount = 0;
        let noChangeCount = 0;
        const maxAttempts = 5; // 最多尝试5次无变化
        const scrollDelay = 1500; // 每次滚动后等待1.5秒

        while (noChangeCount < maxAttempts && isRunning) {
            // 获取当前候选人数量
            currentCount = getCandidateCards().length;

            // 如果数量没有变化，计数器加1
            if (currentCount === lastCount) {
                noChangeCount++;
                addLog(`候选人数量无变化(${noChangeCount}/${maxAttempts})，继续尝试...`, 'info');
            } else {
                noChangeCount = 0;
                addLog(`已加载 ${currentCount} 个候选人(+${currentCount - lastCount})`, 'info');
            }

            lastCount = currentCount;

            // 滚动到页面底部
            window.scrollTo({
                top: document.body.scrollHeight,
                behavior: 'smooth'
            });

            // 等待加载
            await sleep(scrollDelay);
        }

        const finalCount = getCandidateCards().length;

        if (noChangeCount >= maxAttempts) {
            addLog(`✓ 全部加载完成，共 ${finalCount} 个候选人`, 'success');
        } else {
            addLog(`⚠️ 用户停止，已加载 ${finalCount} 个候选人`, 'warning');
        }

        // 稳健操作：加载完成后，显式地滚回顶部，确保从第一条开始处理时DOM已就绪
        addLog('加载完成，正在返回顶部...', 'info');
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
        // 给浏览器充足的时间重新渲染顶部的DOM
        await sleep(2000);

        return getCandidateCards();
    }

    function getCandidateCards() {
        // 尝试多种可能的选择器
        const selectors = [
            '.recommend-item.recommend-resume-item.resume-item-exp',
            '.recommend-resume-item',
            '.resume-item-exp',
            '[class*="recommend-item"]'
        ];

        for (const selector of selectors) {
            const cards = document.querySelectorAll(selector);
            if (cards.length > 0) {
                addLog(`找到 ${cards.length} 个候选人(选择器: ${selector})`, 'info');
                return Array.from(cards);
            }
        }

        return [];
    }

    function extractCandidateInfo(card) {
        const info = {
            name: '',
            gender: '',            // 性别
            age: '',
            education: '',
            experience: '',
            status: '',              // 求职状态
            desiredJob: '',
            desiredSalary: '',
            desiredCity: '',
            skills: [],
            latestCompany: '',
            latestPosition: '',
            latestJobTime: '',       // 最近一份工作的时间段
            latestWorkContent: '',   // 工作内容描述
            element: card
        };

        try {
            // 提取姓名
            const nameEl = card.querySelector('.talent-basic-info__name--inner');
            if (nameEl) info.name = nameEl.textContent.trim();

            // 提取性别（尝试多个可能的选择器）
            const genderEl = card.querySelector('.gender-label, [class*="gender"]');
            if (genderEl) {
                info.gender = genderEl.textContent.trim();
            } else {
                // 备选：从基本信息块中尝试解析（如内容含“男”/“女”）
                const basicInfo = card.querySelector('.talent-basic-info__info, .basic-info');
                if (basicInfo) {
                    const text = basicInfo.textContent;
                    if (text.includes('男')) info.gender = '男';
                    else if (text.includes('女')) info.gender = '女';
                }
            }

            // 提取年龄
            const ageEl = card.querySelector('.age-label');
            if (ageEl) {
                const ageText = ageEl.textContent.trim();
                const ageMatch = ageText.match(/(\d+)/);
                if (ageMatch) info.age = parseInt(ageMatch[1]);
            }

            // 提取学历
            const eduEl = card.querySelector('.education-label');
            if (eduEl) info.education = eduEl.textContent.trim();

            // 提取工作经验
            const expEl = card.querySelector('.work-years-label');
            if (expEl) info.experience = expEl.textContent.trim();

            // 提取求职状态
            const statusEl = card.querySelector('.career-status-label');
            if (statusEl) info.status = statusEl.textContent.trim();

            // -------------------- 移除求职期望 --------------------
            // 按照新需求，不再提取和参考：期望岗位、期望薪资、期望城市

            // 提取技能标签
            const skillEls = card.querySelectorAll('.talent-basic-info__tags .km-tag');
            info.skills = Array.from(skillEls).map(el => el.textContent.trim());

            // 提取最新工作信息
            info.latestCompany = card.querySelector('.resume-item__experience--company, .talent-experience__name')?.innerText || '';
            info.latestPosition = card.querySelector('.resume-item__experience--job, .talent-experience__title')?.innerText || '';

            // 提取最近工作时间
            const timeEl = card.querySelector('.resume-item__experience--time, .talent-experience__time');
            if (timeEl) {
                // 可能是 "2021.05 - 至今" 或 "2019.03 - 2022.04"
                info.latestJobTime = timeEl.innerText.trim();
            }

            // 提取工作内容描述 (尝试获取，可能需要展开)
            // 尝试多个可能的选择器来获取工作描述
            const workContentSelectors = [
                '.talent-experience__desc',
                '.item-detect-content',
                '.resume-item__content',
                'div[class*="content"]',
                'li[class*="content"]'
            ];

            for (const selector of workContentSelectors) {
                const el = card.querySelector(selector);
                if (el && el.textContent.trim().length > 10) { // 长度大于10才算有效描述
                    info.latestWorkContent = el.textContent.trim();
                    break;
                }
            }

        } catch (error) {
            console.error('提取候选人信息失败:', error);
        }

        return info;
    }

    // ==================== 简历详情页操作 ====================

    /**
     * 点击候选人卡片，打开简历详情页
     * @param {Element} card 候选人卡片 DOM 元素
     * @returns {boolean} 是否成功打开
     */
    async function openResumeDetail(card) {
        // 按优先级尝试可点击区域：头像 > 姓名 > 整个卡片
        const clickSelectors = [
            '.talent-basic-info__avatar',
            '.talent-basic-info__name--inner',
            '.resume-item__name',
            '[class*="talent-name"]',
            '[class*="resume-name"]',
            // 智联简历卡片通常整体可点击
            '.recommend-resume-item',
            '.resume-item-exp',
        ];

        let clickTarget = null;
        for (const sel of clickSelectors) {
            clickTarget = card.querySelector(sel) || (card.matches(sel) ? card : null);
            if (clickTarget) break;
        }

        if (!clickTarget) {
            // 退路：直接点击卡片自身
            clickTarget = card;
        }

        addLog(`正在打开简历详情...`, 'info');
        // 确保目标在视口中
        clickTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await sleep(500);
        simulateClick(clickTarget);

        // 等待简历详情页加载（最长 5 秒）
        const detailSelectors = [
            '.resume-detail-wrap',
            '.new-resume-detail',
            '.resume-section-new'
        ];

        for (let i = 0; i < 10; i++) {
            await sleep(500);
            for (const sel of detailSelectors) {
                if (document.querySelector(sel)) {
                    addLog(`✅ 简历详情页已打开 (${sel})`, 'info');
                    return true;
                }
            }
        }

        addLog('⚠️ 未检测到简历详情页加载，将使用卡片信息继续', 'warning');
        return false;
    }

    /**
     * 从当前打开的简历详情页中提取完整简历信息
     * @returns {Object} 包含完整工作经历、教育经历、技能的对象
     */
    function extractFullResumeFromDetail() {
        const detail = {
            allWorkExperiences: [], // 所有工作经历
            allEducations: [],      // 所有教育经历
            selfDescription: '',    // 自我描述/个人简介
            experienceOverview: [], // 经历概览
            allProjectExperiences: [], // 项目经历
        };

        try {
            // ---- 工作经历 ----
            const expSelectors = [
                '.new-work-experiences__item'
            ];

            let expItems = [];
            for (const sel of expSelectors) {
                expItems = Array.from(document.querySelectorAll(sel));
                if (expItems.length > 0) break;
            }

            expItems.forEach(item => {
                const companySelectors = [
                    '.new-work-experiences__work-name > span[title]'
                ];
                const positionSelectors = [
                    '.new-work-experiences__work-job-title'
                ];
                const timeSelectors = [
                    '.new-work-experiences__work-time'
                ];
                const descSelectors = [
                    '.new-work-experiences__desc .is-pre-text'
                ];

                const exp = {
                    company: '',
                    position: '',
                    time: '', // 这里放的是完整的 年份区间 + 实际时长，例如 "2020.10 - 至今 (5年4个月)"
                    actualDuration: '', // 新增：只存放实际时长 "5年4个月"
                    description: '',
                };

                for (const sel of companySelectors) {
                    const el = item.querySelector(sel);
                    if (el) { exp.company = el.textContent.trim(); break; }
                }
                for (const sel of positionSelectors) {
                    const el = item.querySelector(sel);
                    if (el) { exp.position = el.textContent.trim(); break; }
                }
                for (const sel of timeSelectors) {
                    const el = item.querySelector(sel);
                    if (el) {
                        exp.time = el.textContent.trim();
                        // 尝试从类似 "2020.10 - 至今 (5年4个月)" 中提取括号里的实际时长
                        const durationMatch = exp.time.match(/\((.*?)\)/);
                        if (durationMatch) {
                            exp.actualDuration = durationMatch[1];
                        }
                        break;
                    }
                }
                for (const sel of descSelectors) {
                    const el = item.querySelector(sel);
                    if (el && el.textContent.trim().length > 5) {
                        exp.description = el.textContent.trim();
                        break;
                    }
                }

                if (exp.company || exp.position) {
                    detail.allWorkExperiences.push(exp);
                }
            });

            // ---- 经历概览 (位于右侧) ----
            const overviewItems = Array.from(document.querySelectorAll('.km-scrollbar__view .new-resume-sidebar .new-resume-sidebar__inner ul li, .new-resume-sidebar .km-scrollbar__view li')); // 智联右侧概览的通用查找
            // 如果上述选择器找不到，我们还可以直接用工作经历的 actualDuration 作为工作时长的核心参考，因为我们已经在上面提取了。
            // 为了保证结构的稳健，我们直接把在左边提取的所有经历组合成一个新的精简版概览：
            detail.experienceOverview = detail.allWorkExperiences.map(e => {
                return `${e.company} | ${e.position} | 时长: ${e.actualDuration || e.time}`;
            });

            // ---- 教育经历 ----
            const eduSelectors = [
                '.new-education-experiences__item'
            ];

            let eduItems = [];
            for (const sel of eduSelectors) {
                eduItems = Array.from(document.querySelectorAll(sel));
                if (eduItems.length > 0) break;
            }

            eduItems.forEach(item => {
                const school = item.querySelector('.new-education-experiences__item-name')?.textContent.trim() || '';
                const baseInfo = Array.from(item.querySelectorAll('.new-education-experiences__item-bottom span')).map(s => s.textContent.trim());
                const major = baseInfo[0] || '';
                const degree = baseInfo[1] || '';
                const time = item.querySelector('.new-education-experiences__item-time')?.textContent.trim() || '';
                if (school) {
                    detail.allEducations.push({ school, major, degree, time });
                }
            });

            // ---- 自我描述 ----
            const descSelectors = [
                '.resume-section-self-evaluation'
            ];
            for (const sel of descSelectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent.trim().length > 5) {
                    detail.selfDescription = el.textContent.trim();
                    break;
                }
            }

            // ---- 项目经历 ----
            const projectItems = Array.from(document.querySelectorAll(
                '.new-project-experiences__item, [class*="project-experiences__item"]'
            ));
            projectItems.forEach(item => {
                const name = item.querySelector('[class*="project-name"], [class*="name"]')?.textContent.trim() || '';
                const role = item.querySelector('[class*="project-role"], [class*="role"]')?.textContent.trim() || '';
                const time = item.querySelector('[class*="project-time"], [class*="time"]')?.textContent.trim() || '';
                const desc = item.querySelector('[class*="desc"] .is-pre-text, [class*="desc"]')?.textContent.trim() || '';
                if (name) {
                    detail.allProjectExperiences.push({ name, role, time, desc });
                }
            });

        } catch (e) {
            console.error('提取详情页简历信息失败:', e);
        }

        return detail;
    }

    /**
     * 关闭简历详情页，返回列表
     */
    async function closeResumeDetail() {
        const closeSelectors = [
            // 常见关闭/返回按钮
            '.km-drawer__close',
            '.resume-drawer__close',
            '[class*="drawer-close"]',
            '[class*="drawer__close"]',
            '.resume-detail__back',
            '[class*="detail-back"]',
            '[class*="resume-back"]',
            // 通用
            'button[aria-label="Close"]',
            'button[aria-label="关闭"]',
            '.close-btn',
        ];

        for (const sel of closeSelectors) {
            const btn = document.querySelector(sel);
            if (btn) {
                simulateClick(btn);
                await sleep(800);
                addLog('已关闭简历详情页', 'info');
                return;
            }
        }

        // 退路：按 Escape 键
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
        await sleep(800);
        addLog('已按 Esc 关闭简历详情页', 'info');
    }

    // ==================== 候选人筛选 ====================

    function filterCandidate(candidate, config) {
        // 学历筛选
        if (config.filters.education !== '不限') {
            const educationLevels = {
                '初中': 1,
                '高中': 2,
                '中专': 3,
                '大专': 4,
                '本科': 5,
                '硕士': 6,
                '博士': 7
            };

            const requiredLevel = educationLevels[config.filters.education];
            if (requiredLevel) {
                let actualLevel = 0;
                for (const [edu, level] of Object.entries(educationLevels)) {
                    if (candidate.education.includes(edu)) {
                        actualLevel = Math.max(actualLevel, level);
                    }
                }

                if (actualLevel > 0 && actualLevel < requiredLevel) {
                    return {
                        passed: false,
                        reason: `学历不符：要求${config.filters.education}，实际${candidate.education}`
                    };
                }
            }
        }

        // 经验筛选
        if (config.filters.experience !== '不限' && config.filters.experience !== '应届生') {
            const requiredYears = parseInt(config.filters.experience);
            if (!isNaN(requiredYears)) {
                const expMatch = candidate.experience.match(/(\d+)/);
                if (expMatch) {
                    const actualYears = parseInt(expMatch[1]);
                    if (actualYears < requiredYears) {
                        return {
                            passed: false,
                            reason: `经验不符：要求${requiredYears}年，实际${candidate.experience}`
                        };
                    }
                } else if (!candidate.experience.includes('应届')) {
                    return {
                        passed: false,
                        reason: `经验不符：无法解析工作经验"${candidate.experience}"`
                    };
                }
            }
        }

        // 年龄筛选
        if (candidate.age) {
            if (candidate.age < config.filters.ageMin || candidate.age > config.filters.ageMax) {
                return {
                    passed: false,
                    reason: `年龄不符：要求${config.filters.ageMin}-${config.filters.ageMax}岁，实际${candidate.age}岁`
                };
            }
        }

        return {
            passed: true,
            reason: '基础条件符合'
        };
    }

    // ==================== 聊天交互逻辑 ====================
    function getChatHistory() {
        const history = [];
        // 尝试获取所有可能的文本气泡
        // 用户提供的确切Selector: .im-message__bubble-inner
        const bubbles = document.querySelectorAll('.im-message__bubble-inner, .im-list-item, .chat-message, .message-bubble, .km-message-item, .im-chat-item');

        if (bubbles.length === 0) {
            return [];
        }

        bubbles.forEach(bubble => {
            let role = 'candidate'; // 默认为候选人

            // 判断是否是已方发送的消息
            // 检查自身及父级元素 (向上找3层) 是否包含代表"右侧"或"自己"的类名
            let current = bubble;
            for (let i = 0; i < 3; i++) {
                if (!current) break;
                // 只检查classList，避免innerHTML.includes误判子节点类名
                if (current.classList.contains('is-me') ||
                    current.classList.contains('is-right') ||
                    current.classList.contains('im-message-item--me') ||
                    current.classList.contains('im-message-item--right') ||
                    (current.dataset && current.dataset.role === 'me')) {
                    role = 'recruiter';
                    break;
                }
                current = current.parentElement;
            }

            const content = bubble.textContent.trim();
            if (content) {
                history.push({ role, content });
            }
        });

        // 简单去重 (防止selector选到了父子元素导致重复)
        const uniqueHistory = [];
        const seen = new Set();
        history.forEach(h => {
            const key = `${h.role}:${h.content}`;
            if (!seen.has(key)) {
                seen.add(key);
                uniqueHistory.push(h);
            }
        });

        // 只取最近 10 条
        return uniqueHistory.slice(-10);
    }

    async function sendReply(text) {
        if (!text) return false;

        const input = document.querySelector('textarea.km-input__original');
        const sendBtn = document.querySelector('button.km-button--primary'); // 基于用户提供的选择器

        if (!input || !sendBtn) {
            addLog('找不到输入框或发送按钮', 'error');
            return false;
        }

        // 模拟输入：使用原生setter触发React/Vue受控组件更新
        const nativeInputSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
        if (nativeInputSetter && nativeInputSetter.set) {
            nativeInputSetter.set.call(input, text);
        } else {
            input.value = text;
        }
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));

        // 延迟一下等待React/Vue响应
        await new Promise(r => setTimeout(r, 200));

        // 点击发送
        sendBtn.click();
        addLog(`已自动回复: ${text.length > 10 ? text.substring(0, 10) + '...' : text}`, 'success');
        return true;
    }

    async function analyzeChatWithLLM(candidateName, jobTitle, chatHistory) {
        if (!currentConfig.llmConfig || !currentConfig.llmConfig.apiKey) {
            addLog('LLM未配置，无法分析', 'error');
            return null;
        }

        const phrases = currentConfig.replyPhrases.map((p, i) => `${i + 1}. [${p.title}] ${p.content}`).join('\n');

        const prompt = `
你是一个专业的招聘专家助手。请分析以下候选人的聊天记录，判断是否需要回复，如果需要，请从常用语列表中选择最合适的一条。

**候选人信息**: ${candidateName} - ${jobTitle}

**聊天记录** (最近 ${chatHistory.length} 条):
${chatHistory.map(m => `- ${m.role === 'recruiter' ? '我方' : '候选人'}: ${m.content}`).join('\n')}

**可用常用语列表**:
${phrases}

**判断规则**:
1. 如果候选人最近一条消息是询问职位详情、表示兴趣、打招呼，且我方尚未回复，则**需要回复**。
2. 如果我方已经是最后发言者，通常**不需要回复**，除非需要补充信息。
3. 如果候选人表示不感兴趣或不合适，**不需要回复**。
4. 仅从可用常用语中选择，不要自己编造。

**输出格式(必须是纯JSON)**:
{
    "shouldReply": boolean, 
    "phraseIndex": number, // 对应常用语列表的索引(0-based), 如果不回复则为-1
    "reason": "简短理由"
}
`;

        try {
            const response = await callLLMAPI(prompt, currentConfig.llmConfig);
            // 提取JSON
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            return null;
        } catch (e) {
            console.error('LLM分析失败', e);
            return null;
        }
    }

    // ==================== LLM API调用 ====================
    async function callLLMAPI(prompt, llmConfig) {
        const apiUrl = llmConfig.model === 'custom'
            ? llmConfig.customApiUrl
            : 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

        const modelName = llmConfig.model === 'custom'
            ? llmConfig.customModelName
            : llmConfig.model;

        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'POST',
                url: apiUrl,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${llmConfig.apiKey}`
                },
                data: JSON.stringify({
                    model: modelName,
                    messages: [{
                        role: 'user',
                        content: prompt
                    }],
                    temperature: 0.7,
                    max_tokens: 1000
                }),
                timeout: 30000,
                onload: function (response) {
                    if (response.status >= 200 && response.status < 300) {
                        try {
                            const data = JSON.parse(response.responseText);
                            const content = data.choices[0].message.content;
                            resolve(content);
                        } catch (error) {
                            reject(new Error('响应解析失败: ' + error.message));
                        }
                    } else {
                        let errorMsg = `HTTP ${response.status}`;
                        try {
                            const errorData = JSON.parse(response.responseText);
                            errorMsg = errorData.error?.message || errorData.message || errorMsg;
                        } catch (e) {
                            errorMsg = response.responseText || errorMsg;
                        }
                        reject(new Error(errorMsg));
                    }
                },
                onerror: () => reject(new Error('网络请求失败')),
                ontimeout: () => reject(new Error('请求超时'))
            });
        });
    }

    // ==================== LLM智能分析 ====================
    async function analyzeCandidateWithLLM(candidate, jobRequirements, llmConfig, minExperience) {
        // 构建完整工作经历文本（如果打开了详情页则有，否则用卡片摘要）
        let workExpText = '';
        if (candidate.allWorkExperiences && candidate.allWorkExperiences.length > 0) {
            workExpText = candidate.allWorkExperiences.map((exp, i) =>
                `  ${i + 1}. ${exp.company} | ${exp.position} | ${exp.time}\n     ${exp.description || '（无描述）'}`
            ).join('\n');
        } else {
            workExpText = `  ${candidate.latestCompany || '未知'} - ${candidate.latestPosition || '未知'} (${candidate.latestJobTime || '时间未知'})\n  ${candidate.latestWorkContent || '（仅有卡片摘要，无详细描述）'}`;
        }

        // 构建经历概览文本
        let overviewText = '';
        if (candidate.experienceOverview && candidate.experienceOverview.length > 0) {
            overviewText = candidate.experienceOverview.map(o => `  - ${o}`).join('\n');
        } else {
            overviewText = '无独立的经历概览信息';
        }

        // 构建教育经历文本
        let eduText = '';
        if (candidate.allEducations && candidate.allEducations.length > 0) {
            eduText = candidate.allEducations.map(e =>
                `  ${e.school} ${e.major} ${e.degree} ${e.time}`
            ).join('\n');
        } else {
            eduText = `  ${candidate.education || '未知'}`;
        }

        const prompt = `你是一名专业的招聘专家。请基于以下信息，严格评估候选人是否胜任目标岗位。

【岗位要求】
${jobRequirements}
最低相关工作经验年限要求: ${minExperience || '不限'}

【候选人基本信息】
姓名: ${candidate.name || '未知'}
性别: ${candidate.gender || '未知'}
年龄: ${candidate.age || '未知'}岁
学历: ${candidate.education || '未知'}
工作年限: ${candidate.experience || '未知'}
求职状态: ${candidate.status || '未知'}
技能标签: ${candidate.skills ? candidate.skills.join(', ') : '无'}
${candidate.selfDescription ? `自我描述: ${candidate.selfDescription}` : ''}

【经历概览】（这是该候选人最直观的各段工作统计，请**重点参考**此处的时长（如"3年"、"7个月"）断定是否有经验空窗或不够稳定）
${overviewText}

【项目经历】
${candidate.allProjectExperiences && candidate.allProjectExperiences.length > 0 ? candidate.allProjectExperiences.map(p => `项目名称: ${p.name}\n时间: ${p.time}\n角色: ${p.role}\n描述: ${p.description}`).join('\n\n') : '无项目经历'}

【完整工作经历】（按时间倒序，最新在前，包含详细工作内容）
${workExpText}

【教育经历】
${eduText}

【分析指令】
**⚠️ 注意：以下是按序必须完成的评估步骤，不能跳步骤。**

**【步骤一：列出所有工作经历，并逐段标注是否为"强相关主职"】**
请逐一列出候选人的每段工作经历，并对每段判断：
- 该段岗位头衔是否直接属于目标岗位职能领域（如招摄影剪辑师，岗位名必须是"摄影师"/"剪辑师"/"摄影"/"摄像"/"摄影剪辑"等，才算强相关；"运营"/"行政"/"内容"/"新媒体"等不算）
- 标注每段的"实际时长"（从【经历概览】中读取每段的时长，例如"10个月"、"9个月"）
- 标注该段是否计入"强相关工作时长"

**【步骤二：精确加总强相关工作总时长，并与要求年限做判断】**
- 将步骤一中所有标注为强相关的时长（以月为单位）全部加总，得出"强相关总月数"
- **换算公式：X个月 ÷ 12 = Y年（例如38个月 = 3年2个月 = 3.17年）**
- 将"强相关总月数"换算成年，与要求年限做比较：
  - 如果 **强相关总时长 ≥ 要求年限** → **通过！继续步骤三**
  - 如果 **强相关总时长 < 要求年限** → **强制不通过：score ≤ 40，match = false**，reason 中必须写出精确数字（如"强相关工作共28个月（约2.3年），不足要求的3年"）
- **⚠️ 重要：候选人简历卡片上显示的"X年工作经验"是所有工作加总，不代表强相关经验，绝对不能直接引用这个数字用于步骤二的判断！必须自行逐段加总！**

**【步骤三：综合评估其他维度（仅在步骤二通过后才执行）】**
- 步骤二已通过 → 在 60～100 分区间内根据以下维度综合打分：
  - 工作内容深度：核心职能是否贯穿每段经历（加分）
  - 工作稳定性：是否有多段短经历< 10个月（轻微扣分，**不是强制淘汰理由**）
  - 附加加分项：是否具备慕课/录课/会议录制等少数加分技能（有则加分，**没有也不是强制淘汰理由**）

**【强制淘汰触发条件（仅以下情况才强制 score ≤ 40）】**
- ❌ 强相关工作总时长 < 最低要求年限
- ❌ 主职不符合岗位要求（如多数岗位名是"运营/行政"，只是顺带提过相关技能）
- ❌ 在reason中写了负面判定，JSON却给高分（自相矛盾）
- ✅ **稳定性差、缺少加分项经验，只能适当扣分，不构成强制淘汰！**

请以JSON格式输出分析结果，只输出JSON，不要其他内容：
**输出要求（严格遵守）**：
- score 必须是 0 到 100 之间的整数（百分制），绝对不允许输出十分制分数（如 7、88、98 这种小于等于 10 的整数）
- 不得输出小数（如 75.5），必须是整数
- match 当 score 小于 60 时为 false，大于等于 60 时为 true
下面是你应输出的纯 JSON（不要有任何额外内容）：
{
    "score": 百分制整数，例如 72、65、48，绝对不能是 7 或 9.5 这种形式,
    "match": score 大于等于 60 时为 true，小于 60 时为 false,
    "reason": "简短犀利的评价，必须包含：①强相关工作总时长计算结果，②是否达到要求年限，③核心匹配或不匹配点",
    "strengths": ["优势1"],
    "weaknesses": ["不足1"]
}
`;

        try {
            const response = await callLLMAPI(prompt, llmConfig);

            // 尝试提取JSON
            let jsonStr = response.trim();

            // 如果返回的是markdown格式的代码块，提取其中的JSON
            const codeBlockMatch = jsonStr.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
            if (codeBlockMatch) {
                jsonStr = codeBlockMatch[1];
            }

            // 如果没有代码块，尝试找到第一个{到最后一个}
            if (!codeBlockMatch) {
                const firstBrace = jsonStr.indexOf('{');
                const lastBrace = jsonStr.lastIndexOf('}');
                if (firstBrace !== -1 && lastBrace !== -1) {
                    jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
                }
            }

            const result = JSON.parse(jsonStr);

            // 验证必需字段
            if (typeof result.score !== 'number' || typeof result.match !== 'boolean') {
                throw new Error('LLM返回的JSON格式不正确');
            }

            return result;
        } catch (error) {
            throw new Error('LLM分析失败: ' + error.message);
        }
    }

    // ==================== 单个候选人处理 ====================
    async function processCandidate(card, index) {
        // 确保元素可见（重要：解决虚拟滚动或视图错位问题）
        try {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            await sleep(800); // 等待滚动到位
        } catch (e) {
            console.warn('滚动失败:', e);
        }

        addLog(`正在处理候选人 ${index + 1}...`, 'info');

        // 1. 提取信息
        const candidate = extractCandidateInfo(card);
        addLog(`提取信息: ${candidate.name || '未知'} | ${candidate.education} | ${candidate.experience}`, 'info');

        // 2. 基础筛选
        const filterResult = filterCandidate(candidate, currentConfig);
        if (!filterResult.passed) {
            addLog(`❌ 候选人 ${index} 未通过筛选: ${filterResult.reason}`, 'warning');
            throw new Error(filterResult.reason);
        }

        addLog(`✓ 候选人 ${index} 通过基础筛选`, 'success');

        // 2.5 打开简历详情页，提取完整简历信息
        let detailOpened = false;
        try {
            detailOpened = await openResumeDetail(card);
            if (detailOpened) {
                const detailInfo = extractFullResumeFromDetail();
                // 将完整简历信息合并到 candidate 对象
                candidate.allWorkExperiences = detailInfo.allWorkExperiences;
                candidate.allEducations = detailInfo.allEducations;
                candidate.selfDescription = detailInfo.selfDescription;
                candidate.experienceOverview = detailInfo.experienceOverview;
                candidate.allProjectExperiences = detailInfo.allProjectExperiences;

                const expCount = detailInfo.allWorkExperiences.length;
                const eduCount = detailInfo.allEducations.length;
                addLog(`✅ 已读取完整简历：${expCount} 段工作经历，${eduCount} 段教育经历`, 'info');
            }
        } catch (e) {
            addLog(`⚠️ 读取简历详情失败，将用卡片信息: ${e.message}`, 'warning');
        }

        // 3. LLM分析
        addLog(`正在进行LLM分析...`, 'info');
        const analysis = await analyzeCandidateWithLLM(
            candidate,
            currentConfig.jobRequirements,
            currentConfig.llmConfig,
            currentConfig.filters.experience
        );

        // 3.5 关闭简历详情页（回到候选人列表）
        if (detailOpened) {
            try {
                await closeResumeDetail();
                await sleep(500); // 等待页面恢复
            } catch (e) {
                addLog(`⚠️ 关闭简历详情页失败: ${e.message}`, 'warning');
            }
        }

        // 4. 记录结果 + 收集数据
        collectCandidateData(candidate, analysis);

        if (analysis.match) {
            addLog(`✅ 推荐 | ${candidate.name} | 评分:${analysis.score}分 | ${analysis.reason}`, 'success');

            // 5. 自动打招呼
            if (currentConfig.greeting && currentConfig.greeting.enabled) {
                try {
                    // 检查是否已达到打招呼限制
                    if (greetCount >= currentConfig.greeting.maxCount) {
                        addLog(`⚠️ 已达到最大打招呼数量(${currentConfig.greeting.maxCount})，停止打招呼`, 'warning');
                        // 这里我们可以选择停止整个流程，或者只是停止打招呼
                        // 根据用户需求"插件自动完成操作"，可能意味着达到目标后就停了
                        stopAutoProcess();
                        return analysis;
                    }

                    // 查找按钮：确保只匹配"打招呼"，排除"继续聊天"等
                    const greetBtn = Array.from(card.querySelectorAll('button')).find(btn => {
                        const text = btn.textContent.trim();
                        return text === '打招呼' || text.includes('打招呼');
                    });

                    if (greetBtn) {
                        // 记录原始状态
                        const originalText = greetBtn.textContent.trim();

                        // 尝试方式1：模拟真实点击
                        simulateClick(greetBtn);
                        await sleep(1000); // 等待反应

                        // 检查是否成功（按钮文字变化或按钮消失或变成disabled）
                        let isSuccess = false;
                        if (!document.contains(greetBtn) || greetBtn.textContent.trim() !== originalText || greetBtn.disabled) {
                            isSuccess = true;
                        } else {
                            // 尝试方式2：原生click
                            greetBtn.click();
                            await sleep(1000);
                            if (!document.contains(greetBtn) || greetBtn.textContent.trim() !== originalText || greetBtn.disabled) {
                                isSuccess = true;
                            }
                        }

                        if (isSuccess) {
                            greetCount++;
                            updateStats();
                            addLog(`👋 已向 ${candidate.name} 打招呼 (总计: ${greetCount})`, 'success');
                        } else {
                            addLog(`❌ 向 ${candidate.name} 打招呼失败 (点击无反应)`, 'error');
                        }
                    } else {
                        // 可能是因为已经是"继续聊天"状态，或者没找到按钮
                        const chatBtn = Array.from(card.querySelectorAll('button')).find(btn => btn.textContent.includes('继续聊天'));
                        if (chatBtn) {
                            addLog(`ℹ️ ${candidate.name} 已经是沟通中状态，跳过`, 'info');
                        } else {
                            addLog(`⚠️ 未找到 ${candidate.name} 的打招呼按钮`, 'warning');
                        }
                    }
                } catch (e) {
                    addLog(`❌ 打招呼失败: ${e.message}`, 'error');
                }
            }

        } else {
            addLog(`⚠️ 不推荐 | ${candidate.name} | 评分:${analysis.score}分 | ${analysis.reason}`, 'warning');
        }

        return { ...analysis, llmCalled: true };
    }

    // ==================== 候选人数据收集与CSV导出 ====================
    let candidateDataList = []; // 本次轮次所有候选人数据

    /**
     * 将当前候选人的简历信息和 LLM 评价追加到 candidateDataList
     */
    function collectCandidateData(candidate, analysis) {
        try {
            // 工作经历：全部段落拼接，用《》分隔各段，避免\n导致Excel行错位
            const workExpText = (candidate.allWorkExperiences || []).map(e =>
                `${e.company}|${e.position}|${e.time}|实际时长:${e.actualDuration || ''}|${(e.description || '').replace(/\n|\r/g, ' ')}`
            ).join('《》');

            // 项目经历同样清除换行
            const projectText = (candidate.allProjectExperiences || []).map(p =>
                `${p.name}|${p.role}|${p.time}|${(p.desc || '').replace(/\n|\r/g, ' ')}`
            ).join('《》');

            // 教育经历
            const eduText = (candidate.allEducations || []).map(e =>
                `${e.school} ${e.major} ${e.degree} ${e.time}`
            ).join(' / ');

            candidateDataList.push({
                姓名: candidate.name || '',
                性别: candidate.gender || '',
                年龄: candidate.age || '',
                学历: candidate.education || '',
                工作年限: candidate.experience || '',
                求职状态: candidate.status || '',
                技能标签: (candidate.skills || []).join(', '),
                自我描述: (candidate.selfDescription || '').replace(/\n/g, ' '),
                经历概览: (candidate.experienceOverview || []).join(' | '),
                工作经历: workExpText,
                项目经历: projectText,
                教育经历: eduText,
                LLM评分: analysis.score,
                是否推荐: analysis.match ? '推荐' : '不推荐',
                评价理由: analysis.reason || '',
                优势: (analysis.strengths || []).join('; '),
                不足: (analysis.weaknesses || []).join('; '),
                处理时间: new Date().toLocaleString('zh-CN')
            });
            addLog(`📋 已收集候选人数据: ${candidate.name} (共 ${candidateDataList.length} 条)`, 'info');
        } catch (e) {
            console.error('收集候选人数据失败:', e);
        }
    }

    /**
     * 将 candidateDataList 导出为 CSV 并触发浏览器下载
     */
    function exportToCSV() {
        if (!candidateDataList || candidateDataList.length === 0) {
            addLog('⚠️ 暂无候选人数据可导出', 'warning');
            return;
        }

        try {
            const headers = Object.keys(candidateDataList[0]);

            // CSV 转义：含逗号/换行/引号的内容用双引号包裹，内部引号变成 ""
            const escapeCell = (val) => {
                // 先将所有换行符替换为空格，防止Excel把单元格内的\n误判断为新行
                const s = String(val ?? '').replace(/\r?\n/g, ' ');
                if (s.includes(',') || s.includes('"') || s.includes('\n')) {
                    return '"' + s.replace(/"/g, '""') + '"';
                }
                return s;
            };

            const headerRow = headers.map(escapeCell).join(',');
            const dataRows = candidateDataList.map(row =>
                headers.map(h => escapeCell(row[h])).join(',')
            );

            // UTF-8 BOM 防止 Excel 中文乱码
            const csvContent = '\uFEFF' + [headerRow, ...dataRows].join('\r\n');

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const now = new Date();
            const ts = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
            a.href = url;
            a.download = `候选人数据_${ts}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            addLog(`✅ 已导出 ${candidateDataList.length} 条候选人数据，文件名: 候选人数据_${ts}.csv`, 'success');
        } catch (e) {
            addLog(`❌ 导出CSV失败: ${e.message}`, 'error');
        }
    }

    // ==================== 辅助函数 ====================
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ==================== 后台保活（防止浏览器最小化后节流）====================
    let _keepAliveContext = null;
    function startKeepAlive() {
        try {
            if (_keepAliveContext) return; // 已启动，无需重复
            // 创建一个AudioContext并播放极低音量的无声振荡器
            // 浏览器对正在播放音频的标签页不会激进节流定时器
            _keepAliveContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = _keepAliveContext.createOscillator();
            const gainNode = _keepAliveContext.createGain();
            gainNode.gain.value = 0.00001; // 音量极低，几乎无声
            oscillator.connect(gainNode);
            gainNode.connect(_keepAliveContext.destination);
            oscillator.start();
            console.log('✅ 后台保活已启动（AudioContext）');
        } catch (e) {
            console.warn('AudioContext 保活启动失败，将使用备用方案:', e);
            // 备用方案：用 requestAnimationFrame 的副作用维持活跃度
            (function spinLoop() {
                if (!isRunning) return;
                const d = Date.now(); // 简单工作防止被完全冻结
                setTimeout(spinLoop, 500);
            })();
        }
    }

    function stopKeepAlive() {
        if (_keepAliveContext) {
            _keepAliveContext.close().catch(() => { });
            _keepAliveContext = null;
            console.log('⏹ 后台保活已停止');
        }
    }

    /**
     * 智能滚动：优先滚动实际候选人列表容器，最小化时仍然有效
     * 回退到 window.scrollBy
     */
    function smartScrollDown(px = 400) {
        // 尝试找到候选人列表的实际滚动容器（智联招聘推荐页面）
        const scrollSelectors = [
            '.recommend-list',
            '.candidate-list',
            '[class*="recommend-list"]',
            '[class*="candidate-list"]',
            '.page-main',
            'main',
            '.main-content',
            '[class*="main-content"]',
        ];
        for (const sel of scrollSelectors) {
            const el = document.querySelector(sel);
            if (el && el.scrollHeight > el.clientHeight) {
                el.scrollTop += px;
                return; // 找到可滚动容器，直接返回
            }
        }
        // 回退：滚动 document.documentElement 或 body
        const docEl = document.scrollingElement || document.documentElement;
        docEl.scrollTop += px;
        // 兜底：window.scrollBy（视口可见时有效）
        window.scrollBy({ top: px, behavior: 'smooth' });
    }


    // 模拟真实点击
    function simulateClick(element) {
        if (!element) return;
        // 使用 document.defaultView 获取真正的 Window 对象，如果获取失败则为 null
        // 避免在沙箱环境中 window 对象被代理导致 MouseEvent 构造失败
        const view = element.ownerDocument.defaultView || window;
        const options = { bubbles: true, cancelable: true, view: view };
        element.dispatchEvent(new MouseEvent('mousedown', options));
        element.dispatchEvent(new MouseEvent('mouseup', options));
        element.dispatchEvent(new MouseEvent('click', options));
    }

    function updateButtons() {
        const startBtn = document.getElementById('zhaopin-start');
        const stopBtn = document.getElementById('zhaopin-stop');

        if (startBtn && stopBtn) {
            if (isRunning) {
                startBtn.style.display = 'none';
                stopBtn.style.display = 'block';
            } else {
                startBtn.style.display = 'block';
                stopBtn.style.display = 'none';
            }
        }
    }

    // ==================== 互动页面处理 ====================

    /**
     * 获取互动页面的候选人列表项
     */
    function getInteractionCandidates() {
        const candidates = document.querySelectorAll('.im-session-item');
        addLog(`找到 ${candidates.length} 个候选人`, 'info');
        return Array.from(candidates);
    }

    /**
     * 提取候选人姓名
     */
    function extractCandidateName(candidateItem) {
        const nameEl = candidateItem.querySelector('.im-session-item__name-title');
        return nameEl ? nameEl.textContent.trim() : '未知';
    }

    /**
     * 点击候选人打开聊天界面并停留
     */
    async function clickAndStayOnCandidate(candidateItem, index) {
        const name = extractCandidateName(candidateItem);

        try {
            addLog(`[${index}] 正在打开候选人: ${name}`, 'info');

            // 滚动到候选人位置,使其可见
            candidateItem.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });

            // 等待滚动完成
            await sleep(500);

            // 尝试点击内容区域(通常点击这里会打开聊天,而点击头像可能打开简历)
            const contentArea = candidateItem.querySelector('.km-list-item__content');
            if (contentArea) {
                contentArea.click();
                addLog(`[${index}] 点击内容区域打开聊天...`, 'info');
            } else {
                // 如果找不到内容区域,尝试点击整体
                addLog(`[${index}] 未找到内容区域,尝试点击整体...`, 'warning');
                candidateItem.click();
            }

            // 等待聊天界面加载 (1秒)
            await sleep(1000);

            // 停留2-3秒
            const stayTime = 2000 + Math.random() * 1000; // 2-3秒随机
            addLog(`[${index}] 聊天界面已打开,停留 ${Math.round(stayTime / 1000)}秒`, 'success');
            await sleep(stayTime);

            return true;
        } catch (error) {
            addLog(`[${index}] 处理候选人 ${name} 失败: ${error.message}`, 'error');
            return false;
        }
    }

    /**
     * 互动页面自动扫描流程
     */
    async function startInteractionScan() {
        if (!isInteractionPage()) {
            addLog('当前不在互动页面,无法执行扫描', 'error');
            return;
        }

        // 获取最新界面配置 (所见即所得)
        const uiConfig = getConfigFromDOM();
        if (uiConfig) {
            currentConfig = uiConfig;
        }

        // 互动页面扫描不需要LLM配置,只需要操作间隔配置
        if (!currentConfig) {
            currentConfig = loadConfig();
        }

        isRunning = true;
        processedCount = 0;
        successCount = 0;
        failedCount = 0;

        updateStatus('运行中', true);
        updateButtons();
        updateStats();
        addLog('========== 开始互动页面扫描 ==========', 'info');

        try {
            // (新) 优先点击"未读"筛选
            addLog('正在切换到"未读"列表...', 'info');
            const unreadFilter = Array.from(document.querySelectorAll('.km-checkbox__label')).find(el => el.textContent.trim() === '未读');
            if (unreadFilter) {
                unreadFilter.click();
                await sleep(1500); // 等待列表刷新
                addLog('已切换到未读消息列表', 'success');
            } else {
                addLog('未找到"未读"筛选按钮，将扫描全部列表', 'warning');
            }

            const candidates = getInteractionCandidates();

            if (candidates.length === 0) {
                addLog('未找到候选人(可能是没有未读消息),请确认页面已加载', 'warning');
                stopAutoProcess();
                return;
            }

            addLog(`准备扫描 ${candidates.length} 个候选人`, 'info');

            // 依次点击每个候选人
            for (let i = 0; i < candidates.length && isRunning; i++) {
                const candidate = candidates[i];

                // 检查是否已处理过
                if (candidate.dataset.zpScanned) {
                    addLog(`[${i + 1}] 跳过已扫描的候选人`, 'info');
                    continue;
                }

                const success = await clickAndStayOnCandidate(candidate, i + 1);

                if (success) {
                    // ==================== 智能自动回复 ====================
                    try {
                        const name = extractCandidateName(candidate);
                        addLog(`正在分析 ${name} 的聊天记录...`, 'info');

                        // 获取聊天记录
                        const history = getChatHistory();
                        if (history.length === 0) {
                            addLog('未能提取到聊天记录(可能是新对话)', 'warning');
                        }

                        // LLM 分析
                        const analysis = await analyzeChatWithLLM(name, '职位未知', history);

                        if (analysis) {
                            if (analysis.shouldReply && analysis.phraseIndex !== -1) {
                                const phrase = currentConfig.replyPhrases[analysis.phraseIndex];
                                if (phrase) {
                                    addLog(`LLM建议回复: [${phrase.title}] ${analysis.reason}`, 'success');

                                    // 检查是否需要人工审核
                                    const manualReview = document.getElementById('zhaopin-manual-review') ? document.getElementById('zhaopin-manual-review').checked : false;

                                    if (!manualReview) {
                                        const sent = await sendReply(phrase.content);
                                        if (sent) {
                                            addLog('自动回复已发送', 'success');
                                            await sleep(1000); // 等待发送完成
                                        }
                                    } else {
                                        // 仅填充不发送
                                        const input = document.querySelector('textarea.km-input__original');
                                        if (input) {
                                            input.value = phrase.content;
                                            input.dispatchEvent(new Event('input', { bubbles: true }));
                                            addLog('已填充回复建议，请人工确认发送', 'info');
                                        }
                                    }
                                }
                            } else {
                                addLog(`LLM建议忽略: ${analysis.reason || '无理由'}`, 'info');
                            }
                        }
                    } catch (e) {
                        console.error('自动回复流程出错:', e);
                        addLog(`自动回复出错: ${e.message}`, 'error');
                    }
                    // ====================================================

                    candidate.dataset.zpScanned = 'true';
                    successCount++;
                } else {
                    failedCount++;
                }

                processedCount++;
                updateStats();

                // 操作间隔
                if (i < candidates.length - 1) {
                    await sleep(currentConfig.operation.interval);
                }
            }

            addLog('========== 扫描完成 ==========', 'success');
            addLog(`扫描报告: 总计 ${processedCount} 人 | 成功 ${successCount} 人 | 失败 ${failedCount} 人`, 'info');
        } catch (error) {
            addLog('扫描流程异常: ' + error.message, 'error');
            console.error('扫描异常:', error);
        } finally {
            stopAutoProcess();
        }
    }

    // ==================== 自动处理主流程 ====================
    async function startAutoProcess() {
        if (isRunning) {
            addLog('已在运行中', 'warning');
            return;
        }

        // 获取最新界面配置 (所见即所得)
        const uiConfig = getConfigFromDOM();
        if (uiConfig) {
            currentConfig = uiConfig;
        }

        // 验证配置
        if (!currentConfig) {
            alert('请先配置并保存设置！');
            return;
        }

        if (!currentConfig.jobRequirements.trim()) {
            alert('请填写招聘要求！');
            return;
        }

        if (!currentConfig.llmConfig.apiKey) {
            alert('请配置LLM API Key！');
            return;
        }

        // 开始运行
        isRunning = true;
        processedCount = 0;
        successCount = 0;
        failedCount = 0;
        greetCount = 0;
        candidateDataList = []; // 清空上一轮数据，重新收集

        startKeepAlive(); // 启动后台保活，防止浏览器最小化后节流

        updateStatus('运行中', true);
        updateButtons();
        updateStats();
        addLog('========== 开始自动处理 ==========', 'info');

        try {
            // 自动滚动加载所有候选人
            addLog('正在加载所有候选人...', 'info');
            // const candidateCards = await loadAllCandidates(); // 移除静态加载所有候选人

            // if (candidateCards.length === 0) { // 移除静态检查
            //     addLog('未找到候选人，请确认页面已加载', 'warning');
            //     stopAutoProcess();
            //     return;
            // }


            // 动态处理循环 (适应虚拟滚动)
            let noNewCount = 0;
            let scrollAttempts = 0;
            let llmCount = 0; // 实际调用LLM的次数

            while (isRunning) {
                // 1. 检查限额 (改为检查实际LLM调用次数)
                if (llmCount >= currentConfig.operation.maxCount) {
                    addLog(`已达到最大LLM分析数量(${currentConfig.operation.maxCount})，停止运行`, 'success');
                    stopAutoProcess();
                    break;
                }

                // 2. 查找未处理候选人
                const currentCards = getCandidateCards();
                const candidateCard = currentCards.find(card => !card.dataset.zpProcessed);

                if (candidateCard) {
                    try {
                        noNewCount = 0;
                        scrollAttempts = 0;
                        candidateCard.dataset.zpProcessed = 'true';

                        const result = await processCandidate(candidateCard, processedCount + 1);

                        // 如果调用了LLM，增加计数
                        if (result && result.llmCalled) {
                            llmCount++;
                        }

                        successCount++;
                    } catch (err) {
                        failedCount++;
                        addLog(`处理候选人失败: ${err.message}`, 'error');
                    }

                    processedCount++;
                    updateStats();
                    await sleep(currentConfig.operation.interval);
                } else {
                    // 没找到未处理候选人 => 智能滚动寻找新候选人
                    noNewCount++;

                    // 每5次尝试打一次日志，避免刷屏
                    if (noNewCount % 5 === 0) {
                        addLog(`正在寻找更多候选人...`, 'info');
                    }

                    // 记录滚动前位置
                    const beforeScroll = window.scrollY;
                    // 使用智能滚动：优先滚动容器元素，最小化时仍然有效
                    smartScrollDown(400);
                    await sleep(2000); // 等待加载

                    // 检查是否到底
                    const afterScroll = window.scrollY;
                    const isBottom = (window.innerHeight + window.scrollY) >= document.body.offsetHeight - 50;

                    // ========================================================

                    processedCount++; // 处理数+1
                }
            }

            addLog('========== 自动处理循环结束 ==========', 'info');
            addLog(`本次运行报告: 扫描 ${processedCount} 人 | LLM分析 ${llmCount} 人 | 打招呼 ${greetCount} 人`, 'info');
            // 轮次自然结束后自动导出数据
            exportToCSV();
        } catch (error) {
            addLog('自动处理流程异常: ' + error.message, 'error');
            console.error('流程异常:', error);
        } finally {
            stopAutoProcess();
        }
    }

    function stopAutoProcess() {
        isRunning = false;
        stopKeepAlive(); // 停止后台保活
        updateStatus('就绪', false);
        updateButtons();
        if (processedCount > 0) {
            addLog('已停止自动处理', 'info');
            // 手动停止时，如有数据也自动导出
            exportToCSV();
        }
    }

    // ==================== 页面检测与初始化 ====================
    let panelCreated = false; // 标记是否已创建面板

    function isRecommendPage() {
        const url = window.location.href;
        console.log('检查URL:', url);
        return url.includes('/app/recommend');
    }

    function isInteractionPage() {
        const url = window.location.href;
        console.log('检查URL:', url);
        // 互动页面可能是 /app/index, /chat, /app/im 等路径
        return url.includes('/app/index') || url.includes('/chat') || url.includes('interaction') || url.includes('/app/im');
    }

    function checkAndInit() {
        if (isRecommendPage() || isInteractionPage()) {
            const panel = document.querySelector('.zhaopin-assistant-panel');
            if (!panel && !panelCreated) {
                console.log('✅ 检测到目标页面且面板不存在，创建面板...');
                createControlPanel();
                panelCreated = true;
            } else if (panel) {
                panel.style.display = 'block';
            }
        } else {
            // 如果不在目标页面，隐藏面板
            const panel = document.querySelector('.zhaopin-assistant-panel');
            if (panel) {
                panel.style.display = 'none';
            }
        }
    }

    // ==================== 初始化 ====================
    function init() {
        if (!isRecommendPage() && !isInteractionPage()) {
            console.log('不是目标页面,脚本不启动');
            return;
        }

        if (isRecommendPage()) {
            console.log('检测到推荐人才页面,准备启动智联招聘智能助手');
        } else if (isInteractionPage()) {
            console.log('检测到互动页面,准备启动智联招聘智能助手');
        }

        // 等待页面加载完成
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                setTimeout(function () { createControlPanel(); panelCreated = true; }, 1000);
            });
        } else {
            setTimeout(function () { createControlPanel(); panelCreated = true; }, 1000);
        }
    }


    // ==================== 调试工具 ====================
    // 给页面元素加临时高亮边框（用于调试定位）
    function highlightElement(el, color = 'red') {
        const originalOutline = el.style.outline;
        const originalTransition = el.style.transition;

        el.style.outline = `3px solid ${color}`;
        el.style.transition = 'outline 0.3s';
        el.style.zIndex = 999999;

        setTimeout(() => {
            el.style.outline = originalOutline;
            el.style.transition = originalTransition;
        }, 3000);
    }

    function analyzePageStructure() {
        addLog('========== 🕵️ 页面结构分析 ==========', 'info');

        // 1. 查找输入框
        const inputs = document.querySelectorAll('textarea, [contenteditable="true"], input[type="text"]');
        let visibleInputs = 0;
        inputs.forEach((el, i) => {
            if (el.offsetParent !== null && !el.className.includes('zhaopin-')) { // 排除插件自己的输入框
                addLog(`输入框: <${el.tagName.toLowerCase()}> class="${el.className}" id="${el.id}"`, 'info');
                highlightElement(el);
                visibleInputs++;
            }
        });
        if (visibleInputs === 0) addLog('未找到可见的输入框', 'warning');

        // 2. 查找发送按钮
        // 搜索 button, div, span 等可能作为按钮的元素
        const potentialBtns = Array.from(document.querySelectorAll('button, div, span, a'));
        const sendBtns = potentialBtns.filter(el => {
            const text = el.textContent ? el.textContent.trim() : '';
            return (text === '发送' || text === 'Send') && el.offsetParent !== null;
        });

        if (sendBtns.length > 0) {
            sendBtns.forEach((el, i) => {
                addLog(`发送按钮: <${el.tagName.toLowerCase()}> class="${el.className}"`, 'success');
                highlightElement(el, 'green');
            });
        } else {
            addLog('未找到内容为"发送"的按钮', 'warning');
        }

        // 3. (新) 分析聊天记录
        addLog('--- 正在寻找聊天记录容器 ---', 'info');
        // 策略B: 寻找常见的聊天容器类名
        const potentialChatClasses = ['message', 'chat', 'bubble', 'item', 'content', 'msg'];
        const divs = document.querySelectorAll('div');
        let count = 0;
        divs.forEach(div => {
            if (count > 5) return;
            if (div.className && typeof div.className === 'string') {
                const isMatch = potentialChatClasses.some(c => div.className.includes(c));
                if (isMatch && div.innerText.length > 2 && div.offsetParent !== null) {
                    // 排除太大的容器
                    if (div.offsetHeight < 200 && div.offsetWidth > 50) {
                        addLog(`[猜测] 可能是聊天项: class="${div.className}"`, 'info');
                        highlightElement(div, 'yellow');
                        count++;
                    }
                }
            }
        });

        addLog('分析完成。请检查被高亮(红/绿/蓝/黄)的元素，并将日志发给开发者。', 'info');
    }

    // ==================== 启动脚本 ====================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // 添加 SPA 路由变化检测
    // 每秒检查一次 URL 变化
    setInterval(checkAndInit, 1000);

    console.log('✅ 智联招聘智能助手已加载');
})();

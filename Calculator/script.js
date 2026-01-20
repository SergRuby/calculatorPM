/**
 * Продвинутый калькулятор длительности проекта с оценкой рисков
 * Исправлены критические баги, добавлена расширенная рисковая модель
 */

// Конфигурация приложения
const ProjectCalculator = (() => {
    // Конфигурация базовых рисков (динамическая модель)
    const riskConfig = {
        analysis: {
            baseFactors: [
                { name: "Неопределенность требований", baseWeight: 0.15, scaling: 0.05 },
                { name: "Ревью документации", baseWeight: 0.05, scaling: 0.01 },
                { name: "Коммуникационные затраты", baseWeight: 0.10, scaling: 0.03 }
            ],
            description: "Аналитика и проектирование",
            // Дополнительные риски в зависимости от размера
            scalingFactors: {
                small: 0.00,    // < 50 часов
                medium: 0.05,   // 50-200 часов
                large: 0.10,    // 201-500 часов
                xlarge: 0.15    // > 500 часов
            }
        },
        development: {
            baseFactors: [
                { name: "Баги и доработки", baseWeight: 0.20, scaling: 0.08 },
                { name: "Контекстные переключения", baseWeight: 0.10, scaling: 0.03 },
                { name: "Митинги", baseWeight: 0.15, scaling: 0.02 },
                { name: "Ревью кода", baseWeight: 0.10, scaling: 0.02 }
            ],
            description: "Разработка и кодирование",
            scalingFactors: {
                small: 0.00,
                medium: 0.10,
                large: 0.15,
                xlarge: 0.20
            }
        },
        testing: {
            baseFactors: [
                { name: "Регрессионное тестирование", baseWeight: 0.15, scaling: 0.05 },
                { name: "Подготовка данных", baseWeight: 0.05, scaling: 0.01 },
                { name: "Баги и фиксы", baseWeight: 0.10, scaling: 0.04 }
            ],
            description: "Тестирование и верификация",
            scalingFactors: {
                small: 0.00,
                medium: 0.05,
                large: 0.10,
                xlarge: 0.15
            }
        }
    };

    // Факторы влияния (новые параметры)
    const influenceFactors = {
        teamSize: {
            '1': 0.10,           // +10% риск (нет взаимопроверки)
            '2-5': 0.00,         // базовый риск
            '6-10': 0.15,        // +15% риск (координация)
            '11+': 0.30          // +30% риск (коммуникационные издержки)
        },
        techNovelty: {
            'known': 0.00,       // Известный стек
            'partial': 0.20,     // +20% риск
            'new': 0.40          // +40% риск
        },
        projectType: {
            'greenfield': {      // Новый проект
                analysis: 0.10,
                development: 0.15,
                testing: 0.05
            },
            'legacy': {          // Легаси код
                analysis: 0.15,
                development: 0.25,
                testing: 0.20
            },
            'integration': {     // Интеграция
                analysis: 0.20,
                development: 0.20,
                testing: 0.30
            }
        },
        dependencies: {
            'none': 0.00,        // Нет риска
            'internal': 0.10,    // +10% риск
            'external': 0.15,    // +15% риск задержек
            'third-party': 0.30  // +30% риск (API, сервисы)
        }
    };

    // Отраслевые benchmark
    const industryBenchmarks = {
        webDevelopment: {
            riskFactor: 0.45,
            velocity: 6,
            accuracy: 0.75
        },
        enterprise: {
            riskFactor: 0.60,
            velocity: 5,
            accuracy: 0.65
        },
        startup: {
            riskFactor: 0.35,
            velocity: 7,
            accuracy: 0.55
        }
    };

    // Конфигурация по умолчанию
    const defaultConfig = {
        analysisHours: 40,
        developmentHours: 120,
        testingHours: 60,
        workHoursPerDay: 6,
        teamSize: '2-5',
        techNovelty: 'known',
        projectType: 'greenfield',
        dependencies: 'none',
        optimistic: 80,
        pessimistic: 160
    };

    // Состояние приложения
    let state = {
        ...defaultConfig,
        lastSaved: null,
        projectHistory: []
    };

    // DOM элементы
    const elements = {
        // Поля ввода основных часов
        analysisInput: null,
        developmentInput: null,
        testingInput: null,
        workHoursInput: null,
        
        // Новые параметры
        teamSizeInput: null,
        techNoveltyInput: null,
        projectTypeInput: null,
        dependenciesInput: null,
        optimisticInput: null,
        pessimisticInput: null,
        
        // Кнопки
        resetBtn: null,
        saveBtn: null,
        exportBtn: null,
        
        // Риски
        analysisRiskValue: null,
        developmentRiskValue: null,
        testingRiskValue: null,
        totalRiskValue: null,
        
        analysisFactorsList: null,
        developmentFactorsList: null,
        testingFactorsList: null,
        
        analysisRiskTotal: null,
        developmentRiskTotal: null,
        testingRiskTotal: null,
        
        // Индикатор риска
        riskLevelIndicator: null,
        riskMeterFill: null,
        
        // Общие риски проекта
        projectRisksGrid: null,
        
        // Рекомендации
        recommendationsList: null,
        
        // Результаты
        baseEffortValue: null,
        riskEffortValue: null,
        totalEffortValue: null,
        workDaysValue: null,
        
        // PERT анализ
        probP50: null,
        probP75: null,
        probP90: null,
        probabilityDistribution: null,
        
        // Формула и распределение
        formulaDetails: null,
        timeDistribution: null,
        distributionLegend: null,
        
        // Буферы
        buffersGrid: null,
        
        // Уведомления
        notification: null
    };

    /**
     * Инициализация приложения
     */
    function init() {
        initializeElements();
        loadSavedState();
        setupEventListeners();
        updateCalculations();
        setupAccessibility();
        optimizeForLargeScreens();
    }

    /**
     * Инициализация DOM элементов
     */
    function initializeElements() {
        // Основные поля ввода
        elements.analysisInput = document.getElementById('analysis-hours');
        elements.developmentInput = document.getElementById('development-hours');
        elements.testingInput = document.getElementById('testing-hours');
        elements.workHoursInput = document.getElementById('work-hours-per-day');
        
        // Новые параметры
        elements.teamSizeInput = document.getElementById('team-size');
        elements.techNoveltyInput = document.getElementById('tech-novelty');
        elements.projectTypeInput = document.getElementById('project-type');
        elements.dependenciesInput = document.getElementById('dependencies');
        elements.optimisticInput = document.getElementById('optimistic');
        elements.pessimisticInput = document.getElementById('pessimistic');
        
        // Кнопки
        elements.resetBtn = document.getElementById('reset-btn');
        elements.saveBtn = document.getElementById('save-btn');
        elements.exportBtn = document.getElementById('export-btn');
        
        // Риски
        elements.analysisRiskValue = document.getElementById('analysis-risk-value');
        elements.developmentRiskValue = document.getElementById('development-risk-value');
        elements.testingRiskValue = document.getElementById('testing-risk-value');
        
        elements.analysisFactorsList = document.getElementById('analysis-factors-list');
        elements.developmentFactorsList = document.getElementById('development-factors-list');
        elements.testingFactorsList = document.getElementById('testing-factors-list');
        
        elements.analysisRiskTotal = document.getElementById('analysis-risk-total');
        elements.developmentRiskTotal = document.getElementById('development-risk-total');
        elements.testingRiskTotal = document.getElementById('testing-risk-total');
        
        // Индикатор риска
        elements.riskLevelIndicator = document.getElementById('risk-level-indicator');
        elements.riskMeterFill = document.getElementById('risk-meter-fill');
        
        // Общие риски проекта
        elements.projectRisksGrid = document.getElementById('project-risks-grid');
        
        // Рекомендации
        elements.recommendationsList = document.getElementById('recommendations-list');
        
        // Результаты
        elements.baseEffortValue = document.getElementById('base-effort-value');
        elements.riskEffortValue = document.getElementById('risk-effort-value');
        elements.totalEffortValue = document.getElementById('total-effort-value');
        elements.workDaysValue = document.getElementById('work-days-value');
        
        // PERT анализ
        elements.probP50 = document.getElementById('prob-p50');
        elements.probP75 = document.getElementById('prob-p75');
        elements.probP90 = document.getElementById('prob-p90');
        elements.probabilityDistribution = document.getElementById('probability-distribution');
        
        // Формула и распределение
        elements.formulaDetails = document.getElementById('formula-details');
        elements.timeDistribution = document.getElementById('time-distribution');
        elements.distributionLegend = document.getElementById('distribution-legend');
        
        // Буферы
        elements.buffersGrid = document.getElementById('buffers-grid');
        
        // Уведомления
        elements.notification = document.getElementById('notification');
    }

    /**
     * Загрузка сохраненного состояния из localStorage
     */
    function loadSavedState() {
        try {
            const saved = localStorage.getItem('projectCalculatorState');
            if (saved) {
                const parsed = JSON.parse(saved);
                state = { ...state, ...parsed };
                
                // Обновляем поля ввода
                elements.analysisInput.value = state.analysisHours;
                elements.developmentInput.value = state.developmentHours;
                elements.testingInput.value = state.testingHours;
                elements.workHoursInput.value = state.workHoursPerDay;
                elements.teamSizeInput.value = state.teamSize;
                elements.techNoveltyInput.value = state.techNovelty;
                elements.projectTypeInput.value = state.projectType;
                elements.dependenciesInput.value = state.dependencies;
                elements.optimisticInput.value = state.optimistic;
                elements.pessimisticInput.value = state.pessimistic;
                
                state.lastSaved = new Date().toISOString();
                showNotification('Загружены сохраненные данные', 'success');
            }
        } catch (error) {
            console.error('Ошибка загрузки сохраненного состояния:', error);
            showNotification('Ошибка загрузки сохраненных данных', 'error');
        }
    }

    /**
     * Настройка обработчиков событий
     */
    function setupEventListeners() {
        // Обработчики ввода для всех полей
        const inputs = [
            'analysisInput', 'developmentInput', 'testingInput', 'workHoursInput',
            'teamSizeInput', 'techNoveltyInput', 'projectTypeInput', 'dependenciesInput',
            'optimisticInput', 'pessimisticInput'
        ];
        
        inputs.forEach(inputName => {
            if (elements[inputName]) {
                elements[inputName].addEventListener('input', handleInputChange);
                elements[inputName].addEventListener('blur', validateInput);
            }
        });
        
        // Кнопки
        elements.resetBtn.addEventListener('click', handleReset);
        elements.saveBtn.addEventListener('click', handleSave);
        elements.exportBtn.addEventListener('click', handleExport);
        
        // Сохранение при закрытии страницы
        window.addEventListener('beforeunload', handleBeforeUnload);
    }

    /**
     * Настройка доступности
     */
    function setupAccessibility() {
        // Добавляем aria-live области для динамического контента
        const liveRegion = document.createElement('div');
        liveRegion.id = 'aria-live-region';
        liveRegion.setAttribute('aria-live', 'polite');
        liveRegion.setAttribute('aria-atomic', 'true');
        liveRegion.className = 'sr-only';
        document.body.appendChild(liveRegion);
        
        // Устанавливаем фокус на первое поле при загрузке
        elements.analysisInput.focus();
    }

    /**
     * Настройка экспорта
     */
    function setupExport() {
        // Добавляем обработчик для кнопки экспорта
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'e') {
                e.preventDefault();
                handleExport();
            }
        });
    }

function optimizeForLargeScreens() {
    const screenWidth = window.innerWidth;
    const isLargeScreen = screenWidth >= 1600;
    
    if (isLargeScreen) {
        // Увеличиваем максимальные значения для очень больших экранов
        document.querySelectorAll('input[type="number"]').forEach(input => {
            if (input.id.includes('hours') && input.max === '2000') {
                input.max = '5000';
                input.step = '10';
            }
        });
        
        // Увеличиваем максимальное количество рабочих часов
        const workHoursInput = document.getElementById('work-hours-per-day');
        if (workHoursInput && workHoursInput.max === '12') {
            workHoursInput.max = '16';
        }
    }
}

// Вызывать эту функцию при инициализации и при изменении размера окна
window.addEventListener('resize', optimizeForLargeScreens);

    /**
     * Обработчик изменения ввода
     */
    function handleInputChange(event) {
        const { id, value } = event.target;
        
        // Обновляем состояние
        switch(id) {
            case 'analysis-hours':
                state.analysisHours = parseFloat(value) || 0;
                break;
            case 'development-hours':
                state.developmentHours = parseFloat(value) || 0;
                break;
            case 'testing-hours':
                state.testingHours = parseFloat(value) || 0;
                break;
            case 'work-hours-per-day':
                state.workHoursPerDay = parseFloat(value) || 1;
                break;
            case 'team-size':
                state.teamSize = value;
                break;
            case 'tech-novelty':
                state.techNovelty = value;
                break;
            case 'project-type':
                state.projectType = value;
                break;
            case 'dependencies':
                state.dependencies = value;
                break;
            case 'optimistic':
                state.optimistic = Math.max(50, Math.min(90, parseFloat(value) || 80));
                break;
            case 'pessimistic':
                state.pessimistic = Math.max(110, Math.min(200, parseFloat(value) || 160));
                break;
        }
        
        updateCalculations();
    }

    /**
     * Валидация ввода с рекомендациями
     */
    function validateInput(event) {
        const input = event.target;
        let value = parseFloat(input.value);
        
        // Проверка на отрицательные значения
        if (value < 0) {
            value = 0;
            input.value = value;
            showNotification('Значение не может быть отрицательным', 'error');
        }
        
        // Проверка на слишком большие значения
        if (value > 2000 && ['analysis-hours', 'development-hours', 'testing-hours'].includes(input.id)) {
            value = 2000;
            input.value = value;
            showNotification('Значение ограничено 2000 часами', 'warning');
        }
        
        // Специфичные проверки
        switch(input.id) {
            case 'work-hours-per-day':
                if (value < 1) {
                    value = 1;
                    input.value = value;
                    showNotification('Минимум 1 рабочий час в день', 'error');
                }
                if (value > 12) {
                    value = 12;
                    input.value = value;
                    showNotification('Более 12 часов в день нереалистично для долгосрочной работы', 'warning');
                }
                state.workHoursPerDay = value;
                break;
            case 'optimistic':
                if (value < 50 || value > 90) {
                    value = Math.max(50, Math.min(90, value));
                    input.value = value;
                    showNotification('Оптимистичный сценарий должен быть между 50% и 90%', 'info');
                }
                state.optimistic = value;
                break;
            case 'pessimistic':
                if (value < 110 || value > 200) {
                    value = Math.max(110, Math.min(200, value));
                    input.value = value;
                    showNotification('Пессимистичный сценарий должен быть между 110% и 200%', 'info');
                }
                state.pessimistic = value;
                break;
        }
        
        // Проверка баланса между фазами
        validateProjectBalance();
        
        updateCalculations();
    }

    /**
     * Проверка баланса проекта
     */
    function validateProjectBalance() {
        const baseEffort = state.analysisHours + state.developmentHours + state.testingHours;
        const warnings = [];
        
        // Проверка соотношения тестирования и разработки
        if (state.testingHours > 0 && state.developmentHours > 0) {
            const testDevRatio = state.testingHours / state.developmentHours;
            if (testDevRatio < 0.15) {
                warnings.push('Тестирование обычно занимает 15-30% от разработки. Рассмотрите увеличение времени на тестирование.');
            }
            if (testDevRatio > 0.5) {
                warnings.push('Тестирование занимает более 50% от разработки. Проверьте оценку.');
            }
        }
        
        // Проверка продуктивных часов
        if (state.workHoursPerDay > 7) {
            warnings.push('Более 7 продуктивных часов в день могут быть нереалистичны для долгосрочных проектов.');
        }
        
        // Проверка размера проекта
        if (baseEffort > 1000) {
            warnings.push('Проект более 1000 часов. Рассмотрите разбиение на этапы или спринты.');
        }
        
        // Показываем предупреждения если есть
        if (warnings.length > 0) {
            const warningText = warnings.join(' ');
            showNotification(warningText, 'warning');
        }
    }

    /**
     * Обработчик сброса
     */
    function handleReset() {
        // Сброс состояния
        state = { ...defaultConfig, lastSaved: state.lastSaved, projectHistory: state.projectHistory };
        
        // Сброс полей ввода
        elements.analysisInput.value = state.analysisHours;
        elements.developmentInput.value = state.developmentHours;
        elements.testingInput.value = state.testingHours;
        elements.workHoursInput.value = state.workHoursPerDay;
        elements.teamSizeInput.value = state.teamSize;
        elements.techNoveltyInput.value = state.techNovelty;
        elements.projectTypeInput.value = state.projectType;
        elements.dependenciesInput.value = state.dependencies;
        elements.optimisticInput.value = state.optimistic;
        elements.pessimisticInput.value = state.pessimistic;
        
        updateCalculations();
        showNotification('Значения сброшены к настройкам по умолчанию', 'info');
    }

    /**
     * Обработчик сохранения
     */
    function handleSave() {
        try {
            const saveData = {
                analysisHours: state.analysisHours,
                developmentHours: state.developmentHours,
                testingHours: state.testingHours,
                workHoursPerDay: state.workHoursPerDay,
                teamSize: state.teamSize,
                techNovelty: state.techNovelty,
                projectType: state.projectType,
                dependencies: state.dependencies,
                optimistic: state.optimistic,
                pessimistic: state.pessimistic,
                timestamp: new Date().toISOString()
            };
            
            localStorage.setItem('projectCalculatorState', JSON.stringify(saveData));
            
            // Сохраняем в историю проектов
            const projectRecord = {
                ...saveData,
                calculations: getCurrentCalculations()
            };
            
            state.projectHistory.push(projectRecord);
            if (state.projectHistory.length > 10) {
                state.projectHistory.shift(); // Храним только последние 10 проектов
            }
            
            state.lastSaved = new Date().toISOString();
            showNotification('Данные успешно сохранены', 'success');
        } catch (error) {
            console.error('Ошибка сохранения:', error);
            showNotification('Ошибка сохранения данных', 'error');
        }
    }

    /**
     * Обработчик экспорта в Excel
     */
    function handleExport() {
        try {
            if (typeof XLSX === 'undefined') {
                showNotification('Библиотека Excel не загружена. Пожалуйста, обновите страницу.', 'error');
                return;
            }
            
            // Получаем все данные для экспорта
            const calculations = getCurrentCalculations();
            const riskAnalysis = getRiskAnalysis();
            const recommendations = getRecommendations();
            const buffers = calculateBuffers(calculations.totalEffort);
            const pertAnalysis = calculatePERT(calculations.totalEffort);
            
            // Создаем массив данных для Excel
            const excelData = [];
            
            // Заголовок отчета
            excelData.push(['Калькулятор длительности проекта - Отчет']);
            excelData.push(['Дата создания:', new Date().toLocaleString('ru-RU')]);
            excelData.push(['']);
            
            // Раздел 1: Входные параметры
            excelData.push(['РАЗДЕЛ 1: ВХОДНЫЕ ПАРАМЕТРЫ']);
            excelData.push(['Параметр', 'Значение', 'Единица измерения', 'Примечание']);
            excelData.push(['Аналитика и проектирование', state.analysisHours, 'часов', 'Риск: 30-50%']);
            excelData.push(['Разработка и кодирование', state.developmentHours, 'часов', 'Риск: 40-70%']);
            excelData.push(['Тестирование и верификация', state.testingHours, 'часов', 'Риск: 25-45%']);
            excelData.push(['Рабочих часов в день', state.workHoursPerDay, 'часов', '']);
            excelData.push(['Размер команды', getTeamSizeLabel(state.teamSize), '', '']);
            excelData.push(['Новизна технологий', getTechNoveltyLabel(state.techNovelty), '', '']);
            excelData.push(['Тип проекта', getProjectTypeLabel(state.projectType), '', '']);
            excelData.push(['Внешние зависимости', getDependenciesLabel(state.dependencies), '', '']);
            excelData.push(['Оптимистичный сценарий', state.optimistic, '%', '']);
            excelData.push(['Пессимистичный сценарий', state.pessimistic, '%', '']);
            excelData.push(['']);
            
            // Раздел 2: Основные результаты
            excelData.push(['РАЗДЕЛ 2: ОСНОВНЫЕ РЕЗУЛЬТАТЫ']);
            excelData.push(['Показатель', 'Значение', 'Единица измерения', 'Примечание']);
            excelData.push(['Базовая трудоемкость', Math.round(calculations.baseEffort), 'часов', '']);
            excelData.push(['Дополнительно на риски', Math.round(calculations.totalRiskHours), 'часов', 
                          `+${calculations.riskPercentage.toFixed(1)}% к базовой трудоемкости`]);
            excelData.push(['Итоговая длительность', Math.round(calculations.totalEffort), 'часов', '']);
            excelData.push(['В рабочих днях', calculations.workDays.toFixed(1), 'дней', 
                          `при ${state.workHoursPerDay} часах в день`]);
            excelData.push(['Общий уровень риска', `${riskAnalysis.total.percent.toFixed(1)}%`, '', 
                          getRiskLevelText(riskAnalysis.total.percent)]);
            excelData.push(['']);
            
            // Раздел 3: Детализация рисков
            excelData.push(['РАЗДЕЛ 3: ДЕТАЛИЗАЦИЯ РИСКОВ']);
            excelData.push(['Направление', 'Уровень риска', 'Доп.часы', 'Итого часов с рисками']);
            excelData.push(['Аналитика и проектирование', 
                          `${riskAnalysis.analysis.percent.toFixed(1)}%`, 
                          Math.round(riskAnalysis.analysis.hours),
                          Math.round(state.analysisHours + riskAnalysis.analysis.hours)]);
            excelData.push(['Разработка и кодирование', 
                          `${riskAnalysis.development.percent.toFixed(1)}%`, 
                          Math.round(riskAnalysis.development.hours),
                          Math.round(state.developmentHours + riskAnalysis.development.hours)]);
            excelData.push(['Тестирование и верификация', 
                          `${riskAnalysis.testing.percent.toFixed(1)}%`, 
                          Math.round(riskAnalysis.testing.hours),
                          Math.round(state.testingHours + riskAnalysis.testing.hours)]);
            excelData.push(['Риск размера команды', 
                          `${riskAnalysis.team.percent.toFixed(1)}%`, 
                          Math.round(riskAnalysis.team.hours), '-']);
            excelData.push(['Итого по рискам', 
                          `${riskAnalysis.total.percent.toFixed(1)}%`, 
                          Math.round(riskAnalysis.total.hours), '']);
            excelData.push(['']);
            
            // Раздел 4: PERT анализ
            excelData.push(['РАЗДЕЛ 4: PERT АНАЛИЗ (ВЕРОЯТНОСТНЫЙ)']);
            excelData.push(['Вероятность', 'Длительность', 'Описание']);
            excelData.push(['Оптимистичный сценарий', 
                          `${Math.round(pertAnalysis.optimistic)} ч`, 
                          `${state.optimistic}% от базовой`]);
            excelData.push(['Наиболее вероятный (P50)', 
                          `${Math.round(pertAnalysis.p50)} ч`, 
                          '50% вероятность уложиться в срок']);
            excelData.push(['Высокая уверенность (P75)', 
                          `${Math.round(pertAnalysis.p75)} ч`, 
                          '75% вероятность уложиться в срок']);
            excelData.push(['Очень высокая уверенность (P90)', 
                          `${Math.round(pertAnalysis.p90)} ч`, 
                          '90% вероятность уложиться в срок']);
            excelData.push(['Пессимистичный сценарий', 
                          `${Math.round(pertAnalysis.pessimistic)} ч`, 
                          `${state.pessimistic}% от базовой`]);
            excelData.push(['']);
            
            // Раздел 5: Буферы Critical Chain
            excelData.push(['РАЗДЕЛ 5: БУФЕРЫ CRITICAL CHAIN']);
            excelData.push(['Тип буфера', 'Размер', 'Процент', 'Назначение']);
            buffers.forEach(buffer => {
                const percent = (buffer.value / calculations.totalEffort * 100).toFixed(1);
                excelData.push([buffer.name, 
                              `${Math.round(buffer.value)} ч`, 
                              `${percent}%`,
                              buffer.description]);
            });
            excelData.push(['']);
            
            // Раздел 6: Рекомендации
            excelData.push(['РАЗДЕЛ 6: РЕКОМЕНДАЦИИ ПО СНИЖЕНИЮ РИСКОВ']);
            excelData.push(['№', 'Рекомендация', 'Приоритет', 'Категория']);
            
            const allRecommendations = recommendations.length > 0 ? 
                recommendations : 
                ['Риски проекта находятся в приемлемых пределах. Продолжайте планирование.'];
            
            allRecommendations.forEach((rec, index) => {
                let priority = 'Средний';
                let category = 'Общее';
                
                if (rec.includes('очень высокий') || rec.includes('Critical Chain')) {
                    priority = 'Высокий';
                    category = 'Критическое';
                } else if (rec.includes('высокий') || rec.includes('тестирование')) {
                    priority = 'Средний';
                    category = 'Важное';
                }
                
                excelData.push([index + 1, rec, priority, category]);
            });
            
            excelData.push(['']);
            
            // Раздел 7: Формула расчета
            excelData.push(['РАЗДЕЛ 7: ФОРМУЛА РАСЧЕТА']);
            excelData.push(['Итог = Базовая трудоемкость × (1 + ΣКоэффициентов риска)']);
            excelData.push(['Конкретный расчет:', 
                          `${Math.round(calculations.baseEffort)} × (1 + ${(riskAnalysis.total.percent/100).toFixed(2)}) = ${Math.round(calculations.totalEffort)} часов`]);
            excelData.push(['']);
            
            // Создаем книгу Excel
            const wb = XLSX.utils.book_new();
            
            // Создаем основной лист
            const ws = XLSX.utils.aoa_to_sheet(excelData);
            
            // Настраиваем ширину столбцов
            const colWidths = [
                {wch: 30}, // Ширина первого столбца
                {wch: 15}, // Второй столбец
                {wch: 20}, // Третий столбец
                {wch: 40}  // Четвертый столбец
            ];
            ws['!cols'] = colWidths;
            
            // Добавляем стили для заголовков
            const range = XLSX.utils.decode_range(ws['!ref']);
            for (let R = range.s.r; R <= range.e.r; ++R) {
                for (let C = range.s.c; C <= range.e.c; ++C) {
                    const cell_address = {c: C, r: R};
                    const cell_ref = XLSX.utils.encode_cell(cell_address);
                    
                    // Заголовки разделов
                    if (ws[cell_ref] && ws[cell_ref].v && typeof ws[cell_ref].v === 'string') {
                        if (ws[cell_ref].v.startsWith('РАЗДЕЛ')) {
                            ws[cell_ref].s = {
                                font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
                                fill: { fgColor: { rgb: "4F81BD" } },
                                alignment: { horizontal: "center" }
                            };
                        } else if (ws[cell_ref].v === 'Калькулятор длительности проекта - Отчет') {
                            ws[cell_ref].s = {
                                font: { bold: true, sz: 16, color: { rgb: "1F497D" } },
                                alignment: { horizontal: "center" }
                            };
                        }
                    }
                }
            }
            
            // Добавляем лист в книгу
            XLSX.utils.book_append_sheet(wb, ws, "Отчет по проекту");
            
            // Создаем лист с исходными данными
            const rawData = [
                ['ИСХОДНЫЕ ДАННЫЕ ДЛЯ ПОВТОРНОГО ИСПОЛЬЗОВАНИЯ'],
                ['Параметр', 'Значение'],
                ['analysisHours', state.analysisHours],
                ['developmentHours', state.developmentHours],
                ['testingHours', state.testingHours],
                ['workHoursPerDay', state.workHoursPerDay],
                ['teamSize', state.teamSize],
                ['techNovelty', state.techNovelty],
                ['projectType', state.projectType],
                ['dependencies', state.dependencies],
                ['optimistic', state.optimistic],
                ['pessimistic', state.pessimistic],
                ['timestamp', new Date().toISOString()]
            ];
            
            const ws2 = XLSX.utils.aoa_to_sheet(rawData);
            XLSX.utils.book_append_sheet(wb, ws2, "Исходные данные");
            
            // Генерируем имя файла
            const fileName = `Оценка_проекта_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}_${Math.round(calculations.totalEffort)}ч.xlsx`;
            
            // Сохраняем файл
            XLSX.writeFile(wb, fileName);
            
            showNotification('Отчет успешно экспортирован в Excel', 'success');
            
        } catch (error) {
            console.error('Ошибка экспорта в Excel:', error);
            showNotification('Ошибка при экспорте в Excel: ' + error.message, 'error');
            
            // Fallback: экспорт в CSV если Excel не работает
            try {
                exportToCSV();
            } catch (csvError) {
                console.error('Ошибка экспорта в CSV:', csvError);
                showNotification('Не удалось экспортировать данные', 'error');
            }
        }
    }

    /**
     * Экспорт в CSV (резервный вариант)
     */
    function exportToCSV() {
        try {
            const calculations = getCurrentCalculations();
            const riskAnalysis = getRiskAnalysis();
            const recommendations = getRecommendations();
            
            let csvContent = "data:text/csv;charset=utf-8,\uFEFF"; // BOM для корректного отображения в Excel
            
            // Заголовок
            csvContent += "Калькулятор длительности проекта - Отчет\r\n";
            csvContent += `Дата создания:,"${new Date().toLocaleString('ru-RU')}"\r\n\r\n`;
            
            // Входные параметры
            csvContent += "ВХОДНЫЕ ПАРАМЕТРЫ\r\n";
            csvContent += "Параметр,Значение,Единица измерения,Примечание\r\n";
            csvContent += `Аналитика и проектирование,${state.analysisHours},часов,Риск: 30-50%\r\n`;
            csvContent += `Разработка и кодирование,${state.developmentHours},часов,Риск: 40-70%\r\n`;
            csvContent += `Тестирование и верификация,${state.testingHours},часов,Риск: 25-45%\r\n`;
            csvContent += `Рабочих часов в день,${state.workHoursPerDay},часов,\r\n`;
            csvContent += `Размер команды,"${getTeamSizeLabel(state.teamSize)}",,\r\n`;
            csvContent += `Новизна технологий,"${getTechNoveltyLabel(state.techNovelty)}",,\r\n`;
            csvContent += `Тип проекта,"${getProjectTypeLabel(state.projectType)}",,\r\n`;
            csvContent += `Внешние зависимости,"${getDependenciesLabel(state.dependencies)}",,\r\n`;
            csvContent += `Оптимистичный сценарий,${state.optimistic},%,\r\n`;
            csvContent += `Пессимистичный сценарий,${state.pessimistic},%,\r\n\r\n`;
            
            // Основные результаты
            csvContent += "ОСНОВНЫЕ РЕЗУЛЬТАТЫ\r\n";
            csvContent += "Показатель,Значение,Единица измерения,Примечание\r\n";
            csvContent += `Базовая трудоемкость,${Math.round(calculations.baseEffort)},часов,\r\n`;
            csvContent += `Дополнительно на риски,${Math.round(calculations.totalRiskHours)},часов,+${calculations.riskPercentage.toFixed(1)}% к базовой трудоемкости\r\n`;
            csvContent += `Итоговая длительность,${Math.round(calculations.totalEffort)},часов,\r\n`;
            csvContent += `В рабочих днях,${calculations.workDays.toFixed(1)},дней,при ${state.workHoursPerDay} часах в день\r\n\r\n`;
            
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `Оценка_проекта_${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            showNotification('Данные экспортированы в CSV (Excel)', 'success');
        } catch (error) {
            console.error('Ошибка экспорта в CSV:', error);
            showNotification('Ошибка при экспорте в CSV', 'error');
        }
    }

    /**
     * Вспомогательные функции для экспорта
     */
    function getTeamSizeLabel(value) {
        const labels = {
            '1': '1 человек (один разработчик)',
            '2-5': '2-5 человек (малая команда)',
            '6-10': '6-10 человек (средняя команда)',
            '11+': '11+ человек (большая команда)'
        };
        return labels[value] || value;
    }
    
    function getTechNoveltyLabel(value) {
        const labels = {
            'known': 'Известный стек',
            'partial': 'Частично новый',
            'new': 'Полностью новый'
        };
        return labels[value] || value;
    }
    
    function getProjectTypeLabel(value) {
        const labels = {
            'greenfield': 'Зеленый (новый проект)',
            'legacy': 'Легаси (доработка)',
            'integration': 'Интеграция (API/сервисы)'
        };
        return labels[value] || value;
    }
    
    function getDependenciesLabel(value) {
        const labels = {
            'none': 'Нет зависимостей',
            'internal': 'Внутренние (другие команды)',
            'external': 'Внешние (поставщики)',
            'third-party': 'Сторонние (API/сервисы)'
        };
        return labels[value] || value;
    }
    
    function getRiskLevelText(percent) {
        if (percent < 30) return 'Низкий риск';
        if (percent < 50) return 'Средний риск';
        if (percent < 70) return 'Высокий риск';
        return 'Очень высокий риск';
    }

    /**
     * Обработчик перед закрытием страницы
     */
    function handleBeforeUnload(event) {
        // Автоматическое сохранение
        handleSave();
    }

    /**
     * Определение размера проекта
     */
    function getProjectSize(hours) {
        if (hours <= 50) return 'small';
        if (hours <= 200) return 'medium';
        if (hours <= 500) return 'large';
        return 'xlarge';
    }

    /**
     * Расчет рисков для направления с учетом всех факторов
     */
    function calculateRisk(type, hours) {
        const config = riskConfig[type];
        if (!config || hours <= 0) {
            return {
                percent: 0,
                hours: 0,
                factors: [],
                description: config?.description || type
            };
        }
        
        const projectSize = getProjectSize(hours);
        const sizeFactor = config.scalingFactors[projectSize] || 0;
        
        // Расчет базовых факторов с масштабированием
        const factors = config.baseFactors.map(factor => {
            const weight = factor.baseWeight + (factor.scaling || 0) * sizeFactor;
            return {
                name: factor.name,
                weight: weight,
                hours: hours * weight
            };
        });
        
        // Добавление специфичных рисков по типу проекта
        const projectTypeFactors = influenceFactors.projectType[state.projectType];
        if (projectTypeFactors && projectTypeFactors[type]) {
            const typeWeight = projectTypeFactors[type];
            factors.push({
                name: `Риск типа проекта (${state.projectType})`,
                weight: typeWeight,
                hours: hours * typeWeight
            });
        }
        
        // Добавление риска новизны технологий (только для разработки)
        if (type === 'development' && influenceFactors.techNovelty[state.techNovelty]) {
            const techWeight = influenceFactors.techNovelty[state.techNovelty];
            factors.push({
                name: 'Новизна технологий',
                weight: techWeight,
                hours: hours * techWeight
            });
        }
        
        // Добавление риска внешних зависимостей
        if (influenceFactors.dependencies[state.dependencies]) {
            const depWeight = influenceFactors.dependencies[state.dependencies];
            factors.push({
                name: 'Внешние зависимости',
                weight: depWeight,
                hours: hours * depWeight
            });
        }
        
        // Расчет итогов
        const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0);
        const totalHours = factors.reduce((sum, f) => sum + f.hours, 0);
        
        return {
            percent: totalWeight * 100,
            hours: totalHours,
            factors: factors,
            description: config.description
        };
    }

    /**
     * Расчет всех рисков проекта
     */
    function calculateAllRisks() {
        const analysisRisk = calculateRisk('analysis', state.analysisHours);
        const developmentRisk = calculateRisk('development', state.developmentHours);
        const testingRisk = calculateRisk('testing', state.testingHours);
        
        // Добавление риска размера команды
        const teamRisk = influenceFactors.teamSize[state.teamSize] || 0;
        const baseEffort = state.analysisHours + state.developmentHours + state.testingHours;
        const teamRiskHours = baseEffort * teamRisk;
        
        const totalRiskHours = analysisRisk.hours + developmentRisk.hours + testingRisk.hours + teamRiskHours;
        const totalRiskPercent = (totalRiskHours / baseEffort) * 100;
        
        return {
            analysis: analysisRisk,
            development: developmentRisk,
            testing: testingRisk,
            team: {
                percent: teamRisk * 100,
                hours: teamRiskHours,
                description: 'Риск размера команды'
            },
            total: {
                percent: totalRiskPercent,
                hours: totalRiskHours,
                description: 'Общий риск проекта'
            }
        };
    }

    /**
     * Расчет PERT (трехточечная оценка)
     */
    function calculatePERT(baseEstimate) {
        const optimistic = baseEstimate * (state.optimistic / 100);
        const pessimistic = baseEstimate * (state.pessimistic / 100);
        const mostLikely = baseEstimate;
        
        // Формула PERT
        const expected = (optimistic + 4 * mostLikely + pessimistic) / 6;
        const standardDeviation = (pessimistic - optimistic) / 6;
        const variance = Math.pow(standardDeviation, 2);
        
        return {
            optimistic,
            mostLikely,
            pessimistic,
            expected,
            standardDeviation,
            variance,
            p50: expected,
            p75: expected + 0.674 * standardDeviation,
            p90: expected + 1.282 * standardDeviation
        };
    }

    /**
     * Расчет буферов Critical Chain
     */
    function calculateBuffers(totalEffort) {
        const buffers = [];
        
        // Проектный буфер (25% от итоговой оценки)
        buffers.push({
            name: 'Проектный буфер',
            value: totalEffort * 0.25,
            description: 'На непредвиденные обстоятельства по всему проекту'
        });
        
        // Питающие буферы (15% от фазы)
        if (state.analysisHours > 0) {
            buffers.push({
                name: 'Буфер анализа',
                value: state.analysisHours * 0.15,
                description: 'На доработку требований и документации'
            });
        }
        
        if (state.developmentHours > 0) {
            buffers.push({
                name: 'Буфер разработки',
                value: state.developmentHours * 0.15,
                description: 'На дополнительные баги и доработки'
            });
        }
        
        // Ресурсный буфер для больших команд
        if (state.teamSize === '6-10' || state.teamSize === '11+') {
            buffers.push({
                name: 'Ресурсный буфер',
                value: totalEffort * 0.10,
                description: 'На координацию и коммуникацию в большой команде'
            });
        }
        
        return buffers;
    }

    /**
     * Генерация рекомендаций
     */
    function generateRecommendations() {
        const recommendations = [];
        const baseEffort = state.analysisHours + state.developmentHours + state.testingHours;
        const riskAnalysis = calculateAllRisks();
        const totalRiskPercent = riskAnalysis.total.percent;
        
        // Рекомендации по уровню риска
        if (totalRiskPercent > 60) {
            recommendations.push('Уровень риска очень высокий. Рассмотрите разбиение проекта на меньшие этапы или MVP.');
        } else if (totalRiskPercent > 40) {
            recommendations.push('Уровень риска высокий. Планируйте регулярные ревью и контрольные точки.');
        }
        
        // Рекомендации по тестированию
        if (state.testingHours < state.developmentHours * 0.15) {
            recommendations.push('Рекомендуется увеличить время на тестирование до 15-30% от времени разработки.');
        }
        
        // Рекомендации по размеру проекта
        if (baseEffort > 500) {
            recommendations.push('Проект крупный. Рассмотрите использование Agile/Scrum с короткими спринтами (1-2 недели).');
        }
        
        // Рекомендации по команде
        if (state.teamSize === '1') {
            recommendations.push('Один разработчик - высокий риск "бутылочного горлышка". Рассмотрите добавление напарника для код-ревью.');
        } else if (state.teamSize === '11+') {
            recommendations.push('Большая команда требует тщательного планирования коммуникации. Рекомендуется daily standup и регулярные ретроспективы.');
        }
        
        // Рекомендации по технологиям
        if (state.techNovelty === 'new') {
            recommendations.push('Новые технологии требуют времени на изучение. Запланируйте spike-задачи для исследования.');
        }
        
        // Рекомендации по зависимостям
        if (state.dependencies === 'third-party') {
            recommendations.push('Сторонние зависимости могут вызвать задержки. Изучите SLA и предусмотрите fallback-варианты.');
        }
        
        return recommendations;
    }

    /**
     * Обновление всех расчетов и интерфейса
     */
    function updateCalculations() {
        // Расчет базовых показателей
        const baseEffort = state.analysisHours + state.developmentHours + state.testingHours;
        
        // Расчет рисков
        const riskAnalysis = calculateAllRisks();
        const totalRiskHours = riskAnalysis.total.hours;
        const totalRiskPercent = riskAnalysis.total.percent;
        
        // Расчет итоговых показателей
        const riskEffort = totalRiskHours;
        const totalEffort = baseEffort + riskEffort;
        const workDays = totalEffort / state.workHoursPerDay;
        
        // Расчет PERT
        const pertAnalysis = calculatePERT(totalEffort);
        
        // Расчет буферов
        const buffers = calculateBuffers(totalEffort);
        
        // Генерация рекомендаций
        const recommendations = generateRecommendations();
        
        // Обновление интерфейса
        updateRiskDisplay(riskAnalysis, totalRiskPercent);
        updateResultsDisplay(baseEffort, riskEffort, totalEffort, workDays);
        updatePERTDisplay(pertAnalysis);
        updateTimeDistribution(baseEffort, riskEffort, totalRiskPercent);
        updateBuffersDisplay(buffers);
        updateRecommendationsDisplay(recommendations);
        updateProjectRisksDisplay(riskAnalysis);
        updateRiskIndicator(totalRiskPercent);
        updateFormulaDisplay(totalRiskPercent, totalEffort);
        
        // Обновление области для скринридеров
        updateLiveRegion(baseEffort, totalEffort, workDays, totalRiskPercent);
        
        // Валидация и предупреждения
        validateProjectBalance();
    }

    /**
     * Обновление отображения рисков
     */
    function updateRiskDisplay(riskAnalysis, totalRiskPercent) {
        // Обновление значений рисков
        elements.analysisRiskValue.textContent = `${riskAnalysis.analysis.percent.toFixed(0)}%`;
        elements.developmentRiskValue.textContent = `${riskAnalysis.development.percent.toFixed(0)}%`;
        elements.testingRiskValue.textContent = `${riskAnalysis.testing.percent.toFixed(0)}%`;
        
        // Обновление детализации факторов риска
        updateRiskFactorsList(elements.analysisFactorsList, riskAnalysis.analysis);
        updateRiskFactorsList(elements.developmentFactorsList, riskAnalysis.development);
        updateRiskFactorsList(elements.testingFactorsList, riskAnalysis.testing);
        
        // Обновление итогов по рискам
        elements.analysisRiskTotal.innerHTML = `<strong>Итого:</strong> ${Math.round(riskAnalysis.analysis.hours)} часов дополнительно`;
        elements.developmentRiskTotal.innerHTML = `<strong>Итого:</strong> ${Math.round(riskAnalysis.development.hours)} часов дополнительно`;
        elements.testingRiskTotal.innerHTML = `<strong>Итого:</strong> ${Math.round(riskAnalysis.testing.hours)} часов дополнительно`;
    }

    /**
     * Обновление списка факторов риска
     */
    function updateRiskFactorsList(element, riskData) {
        element.innerHTML = '';
        
        riskData.factors.forEach(factor => {
            const factorEl = document.createElement('div');
            factorEl.className = 'risk-factor-item';
            factorEl.innerHTML = `
                <span class="risk-factor-name">${factor.name}</span>
                <span class="risk-factor-percent">${(factor.weight * 100).toFixed(0)}%</span>
            `;
            element.appendChild(factorEl);
        });
    }

    /**
     * Обновление индикатора уровня риска
     */
    function updateRiskIndicator(totalRiskPercent) {
        let riskLevel = '';
        let emoji = '';
        let color = '';
        
        if (totalRiskPercent < 30) {
            riskLevel = 'Низкий риск';
            emoji = '🟢';
            color = '#10b981';
        } else if (totalRiskPercent < 50) {
            riskLevel = 'Средний риск';
            emoji = '🟡';
            color = '#f59e0b';
        } else if (totalRiskPercent < 70) {
            riskLevel = 'Высокий риск';
            emoji = '🟠';
            color = '#f97316';
        } else {
            riskLevel = 'Очень высокий риск';
            emoji = '🔴';
            color = '#ef4444';
        }
        
        elements.riskLevelIndicator.textContent = `${emoji} ${riskLevel}`;
        elements.riskMeterFill.style.width = `${Math.min(totalRiskPercent, 100)}%`;
        elements.riskMeterFill.style.background = `linear-gradient(90deg, #10b981, #f59e0b, #ef4444)`;
    }

    /**
     * Обновление отображения общих рисков проекта
     */
    function updateProjectRisksDisplay(riskAnalysis) {
        elements.projectRisksGrid.innerHTML = '';
        
        const projectRisks = [
            {
                icon: '👥',
                title: 'Размер команды',
                value: `+${riskAnalysis.team.percent.toFixed(0)}% риск`
            },
            {
                icon: '💻',
                title: 'Новизна технологий',
                value: state.techNovelty === 'known' ? 'Низкий риск' : 'Повышенный риск'
            },
            {
                icon: '🏗️',
                title: 'Тип проекта',
                value: state.projectType === 'greenfield' ? 'Новый' : 
                       state.projectType === 'legacy' ? 'Легаси' : 'Интеграция'
            },
            {
                icon: '🔗',
                title: 'Зависимости',
                value: state.dependencies === 'none' ? 'Нет' : 'Есть'
            }
        ];
        
        projectRisks.forEach(risk => {
            const riskEl = document.createElement('div');
            riskEl.className = 'risk-item';
            riskEl.innerHTML = `
                <div class="risk-item-header">
                    <span class="risk-item-icon">${risk.icon}</span>
                    <span class="risk-item-title">${risk.title}</span>
                </div>
                <div class="risk-item-value">${risk.value}</div>
            `;
            elements.projectRisksGrid.appendChild(riskEl);
        });
    }

    /**
     * Обновление отображения результатов
     */
    function updateResultsDisplay(baseEffort, riskEffort, totalEffort, workDays) {
        elements.baseEffortValue.textContent = Math.round(baseEffort);
        elements.riskEffortValue.textContent = Math.round(riskEffort);
        elements.totalEffortValue.textContent = Math.round(totalEffort);
        elements.workDaysValue.textContent = workDays.toFixed(1);
        
        // Добавляем анимацию при изменении значений
        animateValueChange(elements.totalEffortValue, totalEffort);
    }

    /**
     * Обновление отображения PERT анализа
     */
    function updatePERTDisplay(pertAnalysis) {
        elements.probP50.textContent = `${Math.round(pertAnalysis.p50)} ч`;
        elements.probP75.textContent = `${Math.round(pertAnalysis.p75)} ч`;
        elements.probP90.textContent = `${Math.round(pertAnalysis.p90)} ч`;
        
        // Обновление графика распределения
        updateProbabilityDistribution(pertAnalysis);
    }

    /**
     * Обновление графика распределения вероятностей
     */
    function updateProbabilityDistribution(pertAnalysis) {
        elements.probabilityDistribution.innerHTML = '';
        
        // Создаем простую гистограмму
        const min = pertAnalysis.optimistic;
        const max = pertAnalysis.pessimistic;
        const range = max - min;
        
        // Базовые значения для гистограммы
        const values = [
            { label: 'P50', value: pertAnalysis.p50, color: '#3b82f6' },
            { label: 'P75', value: pertAnalysis.p75, color: '#8b5cf6' },
            { label: 'P90', value: pertAnalysis.p90, color: '#ef4444' }
        ];
        
        // Создаем метки
        const labels = document.createElement('div');
        labels.style.display = 'flex';
        labels.style.justifyContent = 'space-between';
        labels.style.position = 'absolute';
        labels.style.bottom = '-25px';
        labels.style.left = '0';
        labels.style.right = '0';
        labels.style.fontSize = 'var(--font-size-xs)';
        labels.style.opacity = '0.7';
        
        ['Оптим.', 'Сред.', 'Песс.'].forEach((label, i) => {
            const span = document.createElement('span');
            span.textContent = label;
            span.style.position = 'absolute';
            span.style.left = `${(i * 50)}%`;
            span.style.transform = 'translateX(-50%)';
            labels.appendChild(span);
        });
        
        elements.probabilityDistribution.appendChild(labels);
        
        // Создаем столбцы гистограммы
        values.forEach((item, index) => {
            const bar = document.createElement('div');
            const position = ((item.value - min) / range) * 100;
            
            bar.style.position = 'absolute';
            bar.style.bottom = '0';
            bar.style.left = `${position}%`;
            bar.style.width = '4px';
            bar.style.height = '60px';
            bar.style.backgroundColor = item.color;
            bar.style.transform = 'translateX(-50%)';
            bar.style.borderRadius = '2px';
            bar.style.opacity = '0.8';
            bar.title = `${item.label}: ${Math.round(item.value)} часов`;
            
            elements.probabilityDistribution.appendChild(bar);
        });
        
        // Линия ожидаемого значения
        const expectedLine = document.createElement('div');
        const expectedPosition = ((pertAnalysis.expected - min) / range) * 100;
        
        expectedLine.style.position = 'absolute';
        expectedLine.style.bottom = '0';
        expectedLine.style.left = `${expectedPosition}%`;
        expectedLine.style.width = '2px';
        expectedLine.style.height = '100%';
        expectedLine.style.backgroundColor = '#ffffff';
        expectedLine.style.transform = 'translateX(-50%)';
        expectedLine.style.opacity = '0.5';
        
        elements.probabilityDistribution.appendChild(expectedLine);
    }

    /**
     * Обновление распределения времени
     */
    function updateTimeDistribution(baseEffort, riskEffort, totalRiskPercent) {
        const total = baseEffort + riskEffort;
        
        // Очищаем предыдущее распределение
        elements.timeDistribution.innerHTML = '';
        elements.distributionLegend.innerHTML = '';
        
        if (total === 0) return;
        
        // Данные для сегментов
        const segments = [
            { 
                hours: state.analysisHours, 
                className: 'segment-analysis', 
                label: 'Анализ',
                gradient: 'var(--gradient-analysis)'
            },
            { 
                hours: state.developmentHours, 
                className: 'segment-development', 
                label: 'Разработка',
                gradient: 'var(--gradient-development)'
            },
            { 
                hours: state.testingHours, 
                className: 'segment-testing', 
                label: 'Тестирование',
                gradient: 'var(--gradient-testing)'
            },
            { 
                hours: riskEffort, 
                className: 'segment-risk', 
                label: 'Риски',
                gradient: 'var(--gradient-risk)'
            }
        ];
        
        // Создаем сегменты
        segments.forEach(segment => {
            if (segment.hours > 0) {
                const widthPercent = (segment.hours / total) * 100;
                
                // Создаем элемент сегмента
                const segmentEl = document.createElement('div');
                segmentEl.className = `time-segment ${segment.className}`;
                segmentEl.style.width = `${widthPercent}%`;
                segmentEl.style.background = segment.gradient;
                segmentEl.setAttribute('role', 'presentation');
                segmentEl.setAttribute('aria-label', `${segment.label}: ${Math.round(segment.hours)}ч (${widthPercent.toFixed(1)}%)`);
                
                // Добавляем подпись если сегмент достаточно широкий
                if (widthPercent > 8) {
                    const labelEl = document.createElement('span');
                    labelEl.className = 'segment-label';
                    labelEl.textContent = `${Math.round(widthPercent)}%`;
                    labelEl.style.color = 'white';
                    labelEl.style.fontSize = 'var(--font-size-xs)';
                    labelEl.style.fontWeight = '600';
                    labelEl.style.textShadow = '0 1px 2px rgba(0, 0, 0, 0.3)';
                    segmentEl.appendChild(labelEl);
                }
                
                elements.timeDistribution.appendChild(segmentEl);
                
                // Добавляем элемент в легенду
                const legendItem = document.createElement('div');
                legendItem.className = 'legend-item';
                legendItem.innerHTML = `
                    <span class="legend-color" style="background: ${segment.gradient}"></span>
                    <span class="legend-text">${segment.label}: ${Math.round(segment.hours)}ч (${widthPercent.toFixed(1)}%)</span>
                `;
                elements.distributionLegend.appendChild(legendItem);
            }
        });
    }

    /**
     * Обновление отображения буферов
     */
    function updateBuffersDisplay(buffers) {
        elements.buffersGrid.innerHTML = '';
        
        buffers.forEach(buffer => {
            const bufferEl = document.createElement('div');
            bufferEl.className = 'buffer-item';
            bufferEl.innerHTML = `
                <div class="buffer-header">
                    <span class="buffer-name">${buffer.name}</span>
                    <span class="buffer-value">${Math.round(buffer.value)}ч</span>
                </div>
                <div class="buffer-description">${buffer.description}</div>
            `;
            elements.buffersGrid.appendChild(bufferEl);
        });
    }

    /**
     * Обновление отображения рекомендаций
     */
    function updateRecommendationsDisplay(recommendations) {
        elements.recommendationsList.innerHTML = '';
        
        if (recommendations.length === 0) {
            const noRecs = document.createElement('div');
            noRecs.className = 'recommendation-item';
            noRecs.innerHTML = `
                <i class="fas fa-check recommendation-icon"></i>
                <div class="recommendation-text">Риски проекта находятся в приемлемых пределах. Продолжайте планирование.</div>
            `;
            elements.recommendationsList.appendChild(noRecs);
            return;
        }
        
        recommendations.forEach((rec, index) => {
            const recEl = document.createElement('div');
            recEl.className = 'recommendation-item';
            recEl.innerHTML = `
                <i class="fas fa-lightbulb recommendation-icon"></i>
                <div class="recommendation-text">${rec}</div>
            `;
            elements.recommendationsList.appendChild(recEl);
        });
    }

    /**
     * Обновление отображения формулы
     */
    function updateFormulaDisplay(totalRiskPercent, totalEffort) {
        const base = state.analysisHours + state.developmentHours + state.testingHours;
        
        if (base > 0) {
            const riskMultiplier = (totalRiskPercent / 100) + 1;
            elements.formulaDetails.textContent = 
                `${base} × ${riskMultiplier.toFixed(2)} = ${Math.round(totalEffort)} часов`;
        } else {
            elements.formulaDetails.textContent = 'Введите данные для расчета';
        }
    }

    /**
     * Обновление области для скринридеров
     */
    function updateLiveRegion(baseEffort, totalEffort, workDays, totalRiskPercent) {
        const liveRegion = document.getElementById('aria-live-region');
        if (liveRegion) {
            const riskLevel = totalRiskPercent < 30 ? 'низкий' : 
                             totalRiskPercent < 50 ? 'средний' : 
                             totalRiskPercent < 70 ? 'высокий' : 'очень высокий';
            
            liveRegion.textContent = 
                `Базовая трудоемкость: ${Math.round(baseEffort)} часов. ` +
                `Дополнительно на риски: ${Math.round(totalEffort - baseEffort)} часов. ` +
                `Итоговая длительность: ${Math.round(totalEffort)} часов, что составляет ${workDays.toFixed(1)} рабочих дней. ` +
                `Уровень риска проекта: ${riskLevel}.`;
        }
    }

    /**
     * Анимация изменения значения
     */
    function animateValueChange(element, newValue) {
        element.classList.remove('pulse');
        void element.offsetWidth; // Trigger reflow
        element.classList.add('pulse');
        setTimeout(() => {
            element.classList.remove('pulse');
        }, 1000);
    }

    /**
     * Показ уведомления
     */
    function showNotification(message, type = 'info') {
        if (!elements.notification) return;
        
        elements.notification.textContent = message;
        elements.notification.className = `notification ${type}`;
        elements.notification.classList.add('show');
        
        setTimeout(() => {
            elements.notification.classList.remove('show');
        }, 5000);
    }

    /**
     * Получение текущих расчетов
     */
    function getCurrentCalculations() {
        const baseEffort = state.analysisHours + state.developmentHours + state.testingHours;
        const riskAnalysis = calculateAllRisks();
        const totalRiskHours = riskAnalysis.total.hours;
        const totalEffort = baseEffort + totalRiskHours;
        const workDays = totalEffort / state.workHoursPerDay;
        
        return {
            baseEffort,
            totalRiskHours,
            totalEffort,
            workDays,
            riskPercentage: (totalRiskHours / baseEffort) * 100,
            pertAnalysis: calculatePERT(totalEffort)
        };
    }

    /**
     * Получение анализа рисков
     */
    function getRiskAnalysis() {
        return calculateAllRisks();
    }

    /**
     * Получение рекомендаций
     */
    function getRecommendations() {
        return generateRecommendations();
    }

    /**
     * Публичный API
     */
    return {
        init,
        getState: () => ({ ...state }),
        updateCalculations,
        reset: handleReset,
        save: handleSave,
        export: handleExport,
        getRiskConfig: () => ({ ...riskConfig }),
        getCalculations: getCurrentCalculations
    };
})();

/**
 * Инициализация приложения после загрузки DOM
 */
document.addEventListener('DOMContentLoaded', () => {
    // Проверяем поддержку localStorage
    if (!window.localStorage) {
        const alertEl = document.createElement('div');
        alertEl.className = 'notification error show';
        alertEl.textContent = 'Ваш браузер не поддерживает сохранение данных. Некоторые функции могут быть недоступны.';
        document.body.appendChild(alertEl);
        setTimeout(() => alertEl.remove(), 5000);
    }
    
    // Проверяем наличие библиотеки SheetJS
    if (typeof XLSX === 'undefined') {
        console.warn('Библиотека SheetJS не загружена. Экспорт в Excel может не работать.');
    }
    
    // Инициализируем приложение
    try {
        ProjectCalculator.init();
        window.ProjectCalculator = ProjectCalculator;
    } catch (error) {
        console.error('Ошибка инициализации приложения:', error);
        showErrorNotification('Произошла ошибка при загрузке приложения. Пожалуйста, обновите страницу.');
    }
});

/**
 * Показ уведомления об ошибке
 */
function showErrorNotification(message) {
    const notification = document.getElementById('notification');
    if (notification) {
        notification.textContent = message;
        notification.className = 'notification error';
        notification.classList.add('show');
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 10000);
    }
}

/**
 * Обработка глобальных ошибок
 */
window.addEventListener('error', (event) => {
    console.error('Произошла ошибка:', event.error);
    showErrorNotification('Произошла ошибка при расчетах. Проверьте введенные данные.');
});

/**
 * Обработка отклоненных промисов
 */
window.addEventListener('unhandledrejection', (event) => {
    console.error('Необработанное отклонение промиса:', event.reason);
    showErrorNotification('Произошла ошибка при обработке данных.');
});
document.addEventListener('DOMContentLoaded', () => {
    // ЖЕСТКАЯ ПРИВЯЗКА: Находим все элементы
    const textArea = document.getElementById('text-area');
    const textDisplay = document.getElementById('text-display'); 
    const customCursor = document.getElementById('custom-cursor'); 
    const wordCountDisplay = document.getElementById('word-count'); 
    const copyButton = document.getElementById('copy-button'); 
    const clearButton = document.getElementById('clear-button'); 
    const settingsButton = document.getElementById('settings-button'); 
    const settingsModal = document.getElementById('settings-modal');   
    const closeModal = document.querySelector('.close-button');       
    
    // Элементы настроек
    const t9EnabledCheckbox = document.getElementById('t9-enabled');
    const t9DictionaryTextarea = document.getElementById('t9-dictionary');
    const soundEnabledCheckbox = document.getElementById('sound-enabled');
    const smoothTypingCheckbox = document.getElementById('smooth-typing-enabled'); 
    const smoothCursorCheckbox = document.getElementById('smooth-cursor-enabled'); 

    
    if (!textArea || !customCursor || !wordCountDisplay || !textDisplay || !copyButton || !clearButton || !settingsButton || !settingsModal) {
        console.error("Критическая ошибка: не удалось найти все необходимые элементы DOM.");
        return; 
    }

    let isSoundReady = false; 
    let typingTimer;
    let previousText = textArea.value; 
    let T9_DICTIONARY = {}; 
    
    // --- НАСТРОЙКИ ПО УМОЛЧАНИЮ ---
    const DEFAULT_SETTINGS = {
        t9Enabled: true,
        t9Dictionary: 'ч=я',
        soundEnabled: true,
        smoothTypingEnabled: true, 
        smoothCursorEnabled: true  
    };
    
    // --- ФУНКЦИИ УПРАВЛЕНИЯ НАСТРОЙКАМИ ---
    function loadSettings() {
        const settings = JSON.parse(localStorage.getItem('wordCounterSettings')) || DEFAULT_SETTINGS;
        
        t9EnabledCheckbox.checked = settings.t9Enabled;
        t9DictionaryTextarea.value = settings.t9Dictionary;
        soundEnabledCheckbox.checked = settings.soundEnabled;
        smoothTypingCheckbox.checked = settings.smoothTypingEnabled;
        smoothCursorCheckbox.checked = settings.smoothCursorEnabled;
        
        applyCursorSmoothness(settings.smoothCursorEnabled); 

        parseT9Dictionary(settings.t9Dictionary);
    }

    function saveSettings() {
        const settings = {
            t9Enabled: t9EnabledCheckbox.checked,
            t9Dictionary: t9DictionaryTextarea.value,
            soundEnabled: soundEnabledCheckbox.checked,
            smoothTypingEnabled: smoothTypingCheckbox.checked,
            smoothCursorEnabled: smoothCursorCheckbox.checked
        };
        localStorage.setItem('wordCounterSettings', JSON.stringify(settings));
        
        parseT9Dictionary(settings.t9Dictionary);
        applyCursorSmoothness(settings.smoothCursorEnabled);
        
        // Перезапускаем отображение текста при изменении настройки плавности
        updateTextDisplay(textArea.value, previousText, true); 
    }

    function parseT9Dictionary(text) {
        T9_DICTIONARY = {};
        const pairs = text.split(',');
        pairs.forEach(pair => {
            const [key, value] = pair.trim().split('=').map(s => s.trim().toLowerCase());
            if (key && value) {
                T9_DICTIONARY[key] = value;
            }
        });
        updateCounts(); 
    }
    
    // ФИКС: Установил плавность на 0.3s
    function applyCursorSmoothness(enabled) {
        customCursor.style.transition = enabled 
            ? 'transform 0.3s ease-out, opacity 0.2s, background-color 0.2s' /* Твои 0.3s */
            : 'none';
    }


    // --- ФУНКЦИЯ ДЛЯ СЧЕТЧИКА/КОПИРОВАНИЯ ---
    function getCorrectedText(text) {
        if (!T9_DICTIONARY || !t9EnabledCheckbox.checked) {
             return text; 
        }
        
        return text.split(/(\s+)/).map(segment => {
            if (segment.match(/\s+/)) {
                return segment; 
            }
            const cleanWord = segment.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g,"").toLowerCase();
            return T9_DICTIONARY[cleanWord] || segment;
        }).join('');
    }

    // --- ГЛАВНАЯ ФУНКЦИЯ ДЛЯ ПЛАВНОГО ТЕКСТА ---
    function updateTextDisplay(currentText, oldText, forceReset = false) {
        if (!smoothTypingCheckbox.checked) {
             // Если плавность выключена, просто обновляем весь текст и выходим
            textDisplay.innerHTML = currentText.split('').map(char => 
                `<span style="opacity: 1;">${char === '\n' ? '<br>' : char}</span>`
            ).join('');
            return;
        }
        
        // Если T9 сработал или была вставка, или сменилась настройка - сбрасываем весь текст
        if (forceReset || currentText.length - oldText.length > 1 || currentText.includes(oldText) === false) {
            textDisplay.innerHTML = currentText.split('').map(char => 
                `<span style="opacity: 1; transition: opacity 0.4s ease-out;">${char === '\n' ? '<br>' : char}</span>`
            ).join('');
            return;
        }

        const currentLength = currentText.length;
        const previousLength = oldText.length;
        
        // 1. Обработка удаления (Backspace/Delete)
        if (currentLength < previousLength) {
            const diff = previousLength - currentLength;
            for (let i = 0; i < diff; i++) {
                if (textDisplay.lastChild) {
                    textDisplay.removeChild(textDisplay.lastChild);
                }
            }
            return;
        }

        // 2. Обработка новой буквы
        if (currentLength > previousLength) {
            const newChar = currentText.substring(previousLength, currentLength); 
            
            // Добавление новой буквы с плавностью (0.4с)
            const charContent = newChar === '\n' ? '<br>' : newChar; 
            
            const newSpan = document.createElement('span');
            newSpan.style.opacity = '0';
            newSpan.style.transition = 'opacity 0.4s ease-out'; 
            
            if (newChar === '\n') {
                newSpan.innerHTML = '<br>';
            } else {
                newSpan.textContent = newChar;
            }
            
            textDisplay.appendChild(newSpan);
            
            requestAnimationFrame(() => {
                newSpan.style.opacity = '1';
            });
        }
    }

    // --- ГЛОБАЛЬНАЯ НАСТРОЙКА ЗВУКА ---
    const universalKeySound = new Audio('key_press.wav');
    const AUDIO_CONTEXT = new (window.AudioContext || window.webkitAudioContext)();
    
    // --- 1. Загрузка, Сохранение и Прокрутка ---
    loadSettings(); 
    
    const savedText = localStorage.getItem('myWordCounterText');
    if (savedText) {
        textArea.value = savedText;
        previousText = savedText;
        // Инициализируем плавность текста при загрузке
        updateTextDisplay(savedText, ''); 
        scrollTextToBottom();
    } else {
        previousText = '';
        textDisplay.innerHTML = ''; // Инициализируем text-display
    }
    updateCounts(); 

    // КЛЮЧЕВОЙ ОБРАБОТЧИК: INPUT
    textArea.addEventListener('input', () => {
        let currentText = textArea.value;
        const oldText = previousText;
        let cursorPosition = textArea.selectionStart;
        let t9Applied = false;

        // --- ЛОГИКА АВТОЗАМЕНЫ T9 ---
        if (t9EnabledCheckbox.checked && Object.keys(T9_DICTIONARY).length > 0 && 
            currentText.length > oldText.length && currentText[cursorPosition - 1] === ' ') {
            
            const textBeforeSpace = currentText.substring(0, cursorPosition - 1); 
            const match = textBeforeSpace.match(/([^\s]+)$/);
            
            if (match) {
                const wordToReplace = match[1];
                const wordStart = textBeforeSpace.lastIndexOf(wordToReplace);
                const cleanWord = wordToReplace.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g,"").toLowerCase();
                
                if (T9_DICTIONARY[cleanWord]) {
                    const replacement = T9_DICTIONARY[cleanWord];
                    
                    const newText = currentText.substring(0, wordStart) + 
                                     replacement + 
                                     currentText.substring(wordStart + wordToReplace.length);

                    textArea.value = newText;
                    
                    const newCursorPosition = wordStart + replacement.length + 1; // +1 за пробел
                    textArea.setSelectionRange(newCursorPosition, newCursorPosition);

                    currentText = newText; 
                    cursorPosition = newCursorPosition; 
                    t9Applied = true; // Флаг T9
                }
            }
        }
        // --- КОНЕЦ ЛОГИКИ АВТОЗАМЕНЫ ---

        localStorage.setItem('myWordCounterText', currentText);
        
        // Обновляем текст с учетом T9
        updateTextDisplay(currentText, oldText, t9Applied); 
        previousText = currentText; 
        
        updateCounts(); 
        scrollTextToBottom(); // <-- Прокручивает вниз и теперь вызывает syncScroll
        // 🔥 УБРАНО: updateCursorPosition(cursorPosition);
        
    });
    
    // --- ФУНКЦИОНАЛ НАСТРОЕК ---
    settingsButton.addEventListener('click', () => {
        settingsModal.style.display = 'block';
    });
    
    closeModal.addEventListener('click', () => {
        settingsModal.style.display = 'none';
        saveSettings(); 
    });

    window.addEventListener('click', (event) => {
        if (event.target == settingsModal) {
            settingsModal.style.display = 'none';
            saveSettings(); 
        }
    });
    
    // Обработчики изменений настроек
    [t9EnabledCheckbox, t9DictionaryTextarea, soundEnabledCheckbox, smoothTypingCheckbox, smoothCursorCheckbox].forEach(el => {
        el.addEventListener(el.tagName === 'TEXTAREA' ? 'input' : 'change', saveSettings);
    });

    // --- ФУНКЦИОНАЛ КНОПОК ---
    clearButton.addEventListener('click', () => {
        if (textArea.value.length > 0) {
            textArea.value = '';
            localStorage.setItem('myWordCounterText', '');
            textDisplay.innerHTML = ''; // Сбрасываем дисплей
            previousText = '';
            updateCounts();
            updateCursorPosition();
            
            // ... (Эффект кнопки)
            clearButton.style.borderColor = 'var(--accent-color)';
            clearButton.style.color = 'var(--accent-color)';
            clearButton.style.background = 'rgba(208, 0, 0, 0.1)';
            setTimeout(() => {
                clearButton.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                clearButton.style.color = 'rgba(255, 255, 255, 0.4)';
                clearButton.style.background = 'transparent';
            }, 300);
        }
    });
    
    copyButton.addEventListener('click', async () => {
        const textToCopy = getCorrectedText(textArea.value);
        const originalTooltip = copyButton.dataset.tooltip;
        
        try {
            await navigator.clipboard.writeText(textToCopy);
            copyButton.dataset.tooltip = 'Скопировано!';
            copyButton.style.borderColor = 'var(--accent-color)';
            copyButton.style.color = 'var(--accent-color)';
            copyButton.style.background = 'rgba(208, 0, 0, 0.1)';
            
        } catch (err) {
            copyButton.dataset.tooltip = 'Ошибка';
        }
        
        setTimeout(() => {
            copyButton.dataset.tooltip = originalTooltip;
            copyButton.style.borderColor = 'rgba(255, 255, 255, 0.1)';
            copyButton.style.color = 'rgba(255, 255, 255, 0.4)';
            copyButton.style.background = 'transparent';
        }, 2000);
    });
    
    function scrollTextToBottom() {
        textArea.scrollTop = textArea.scrollHeight;
        syncScroll();
    }
    
    // СИНХРОНИЗАЦИЯ ПРОКРУТКИ
    function syncScroll() {
        textDisplay.scrollTop = textArea.scrollTop;
        // 🔥 ИЗМЕНЕНИЕ: Обновляем позицию каретки только после синхронизации скролла
        updateCursorPosition();
    }
    textArea.addEventListener('scroll', syncScroll); 
    
    function updateCounts() {
        const correctedText = getCorrectedText(textArea.value); 
        const words = correctedText.trim().split(/\s+/).filter(word => word.length > 0);
        const wordCount = words.length;
        wordCountDisplay.textContent = wordCount; 
    }
    
    // --- 2. Звук печати и УПРАВЛЕНИЕ КАРЕТКОЙ ---
    document.addEventListener('click', activateSound, { once: true });
    document.addEventListener('keydown', activateSound, { once: true });

    function activateSound() {
        isSoundReady = true;
        if (AUDIO_CONTEXT.state === 'suspended') {
            AUDIO_CONTEXT.resume().catch(e => console.error("Не удалось возобновить AudioContext:", e));
        }
        
        textArea.removeEventListener('keydown', handleKeyPress);
        textArea.addEventListener('keydown', handleKeyPress);
    }

    function handleKeyPress(e) {
        if (!isSoundReady) return; 
        
        // Включаем режим "печатаю" (отключает мигание каретки)
        customCursor.classList.add('is-typing');
        
        // Сбрасываем старый таймер и ставим новый
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => {
            // Если 300мс прошло - выключаем режим "печатаю" (и включается мигание из CSS)
            customCursor.classList.remove('is-typing');
        }, 300); // 300мс задержки

        if (!soundEnabledCheckbox.checked) return; 

        const key = e.key;
        if (key.length > 1 && key !== ' ') {
            return; 
        }
        
        universalKeySound.currentTime = 0; 
        universalKeySound.play().catch(error => {
             // Игнорируем частые ошибки Promise
        });
    }
    
    // --- 3. Плавная Каретка ---
    
    function updateCursorPosition(selectionPoint = textArea.selectionStart) {
        if (document.activeElement !== textArea) {
            customCursor.style.opacity = '0'; 
            return;
        }

        const cursorData = getCursorXY(textArea, selectionPoint);
        
        if (cursorData) {
            // Мгновенное обновление позиции, если плавность выключена
            if (!smoothCursorCheckbox.checked) {
                customCursor.style.transition = 'none';
            }
            
            // Координаты уже рассчитаны относительно .main-content
            customCursor.style.transform = `translate(${cursorData.x}px, ${cursorData.y}px)`;
            
            // Восстанавливаем плавность после мгновенного перемещения
            if (!smoothCursorCheckbox.checked) {
                requestAnimationFrame(() => {
                    applyCursorSmoothness(true); 
                });
            }

            customCursor.style.opacity = '1';
        } else {
            customCursor.style.opacity = '0';
        }
    }
    
    // Обработчики, которые теперь вызывают коррекцию позиции
    textArea.addEventListener('focus', updateCursorPosition);
    textArea.addEventListener('blur', () => {
        customCursor.style.opacity = '0';
        clearTimeout(typingTimer);
        customCursor.classList.remove('is-typing'); 
    });
    // Keyup нужен чтобы каретка двигалась сразу после отпускания клавиши (включая стрелки)
    textArea.addEventListener('keyup', (e) => {
        // Убеждаемся, что scrollTextToBottom не мешает стрелкам
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
             updateCursorPosition();
             syncScroll(); // При скролле стрелками тоже синхронизируем
        } else {
             updateCursorPosition();
        }
    });
    textArea.addEventListener('mouseup', updateCursorPosition);
    textArea.addEventListener('scroll', syncScroll); // 🔥 ИЗМЕНЕНИЕ: Теперь scroll вызывает syncScroll, а тот уже вызывает updateCursorPosition

    // Упрощенная и надежная функция getCursorXY (ФИКС)
    function getCursorXY(input, selectionPoint) {
        
        const div = document.createElement('div');
        const copyStyle = getComputedStyle(input);
        
        const styleProps = [
            'font-size', 'font-family', 'font-weight', 'line-height',
            'width', 'padding-top', 'padding-right', 'padding-bottom', 
            'padding-left', 'text-align', 'box-sizing', 'white-space', 
            'word-break', 'border-width', 'letter-spacing'
        ];
        
        for (const prop of styleProps) {
            div.style[prop] = copyStyle[prop];
        }
        
        // Нам нужны координаты относительно .main-content (родителя)
        div.style.position = 'absolute';
        div.style.left = '0px'; 
        div.style.top = '0px'; 
        div.style.visibility = 'hidden'; 
        div.style.overflow = 'hidden';
        
        const span = document.createElement('span');
        span.textContent = input.value.substring(0, selectionPoint);
        div.appendChild(span);

        // Используем специальный span для получения координат каретки
        const caretSpan = document.createElement('span');
        caretSpan.innerHTML = ' '; 
        caretSpan.style.visibility = 'hidden';
        div.appendChild(caretSpan);
        
        // ВАЖНО: Прикрепляем к родителю
        input.parentElement.appendChild(div);

        // Синхронизируем скролл для точного расчета
        div.scrollTop = input.scrollTop;
        div.scrollLeft = input.scrollLeft;
        
        const { offsetLeft: caretX, offsetTop: caretY } = caretSpan;
        input.parentElement.removeChild(div);
        
        // Получаем отступы из стилей
        const paddingLeft = parseInt(copyStyle.paddingLeft); 
        const paddingTop = parseInt(copyStyle.paddingTop);
        
        // Координаты: position внутри .main-content (родителя)
        return {
            x: caretX - input.scrollLeft + paddingLeft, 
            y: caretY - input.scrollTop + paddingTop - 3 // -3 для небольшой коррекции line-height
        };
    }
    
    updateCursorPosition();
});


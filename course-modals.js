/**
 * ==============================================================================
 * course-modals.js — מנוע ההדרכה והפצת הקורס
 * מערכות הפעלה (20594) • האוניברסיטה הפתוחה
 * ==============================================================================
 * 1. חלון מדריך ומפת האתר (מוצג אוטומטית בכניסה ראשונה אי-פעם לעמוד הראשי בלבד)
 * 2. חלון שיתוף ומאגר הקורסים (מוצג בעמוד הראשי בלבד החל מ-24 שעות לאחר כניסה ראשונה וכל 5 ימים)
 * מנוהל במלואו באמצעות localStorage ללא איסוף מידע וללא שרת.
 * ==============================================================================
 */

(function () {
    'use strict';

    if (window.__OS_MODALS_INITIALIZED__) return;
    window.__OS_MODALS_INITIALIZED__ = true;

    const COURSE_URL = 'https://operating-system-5l3.pages.dev/';
    const PORTAL_URL = 'https://all-the-courses.pages.dev/';

    const STORAGE_KEYS = {
        FIRST_VISIT: 'os_modal_first_seen_ts',
        WELCOME_SHOWN: 'os_welcome_modal_shown',
        SHARE_LAST_SHOWN: 'os_last_share_popup_ts'
    };

    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const FIVE_DAYS_MS = 5 * ONE_DAY_MS;

    let activeWelcomeEscHandler = null;
    let activeShareEscHandler = null;

    function isMainPage() {
        try {
            const pathname = (window.location.pathname || '').toLowerCase().replace(/\\/g, '/');
            if (pathname === '' || pathname === '/' || pathname.endsWith('/')) return true;
            const segments = pathname.split('/').filter(Boolean);
            if (segments.length === 0) return true;
            const lastSegment = segments[segments.length - 1];
            return lastSegment === 'index.html' || lastSegment === 'index.htm' || lastSegment === 'index';
        } catch (e) {
            return false;
        }
    }

    function isStorageAvailable() {
        try {
            const testKey = '__os_ls_test__';
            localStorage.setItem(testKey, '1');
            localStorage.removeItem(testKey);
            return true;
        } catch (e) {
            return false;
        }
    }

    function injectStyles() {
        if (document.getElementById('os-modals-styles')) return;

        const styleEl = document.createElement('style');
        styleEl.id = 'os-modals-styles';
        styleEl.textContent = `
            @keyframes osFadeInBackdrop {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes osScaleInModal {
                from { opacity: 0; transform: scale(0.94) translateY(16px); }
                to { opacity: 1; transform: scale(1) translateY(0); }
            }
            @keyframes osToastSlide {
                from { opacity: 0; transform: translate(-50%, -20px); }
                to { opacity: 1; transform: translate(-50%, 0); }
            }

            .os-backdrop {
                position: fixed;
                inset: 0;
                background: rgba(15, 23, 42, 0.72);
                backdrop-filter: blur(4px);
                -webkit-backdrop-filter: blur(4px);
                z-index: 99999;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 16px;
                opacity: 0;
                animation: osFadeInBackdrop 0.25s ease-out forwards;
                font-family: 'Heebo', 'Rubik', system-ui, -apple-system, sans-serif;
                direction: rtl;
                text-align: right;
                box-sizing: border-box;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
            }
            .os-backdrop * {
                box-sizing: border-box;
            }

            .os-modal-card {
                position: relative;
                width: 100%;
                background: #ffffff;
                color: #0f172a;
                border: 1.5px solid #99f6e4;
                border-radius: 22px;
                box-shadow: 0 24px 54px -12px rgba(15, 23, 42, 0.42), 0 0 28px rgba(13, 148, 136, 0.22);
                display: flex;
                flex-direction: column;
                max-height: 88vh;
                opacity: 0;
                animation: osScaleInModal 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                overflow: hidden;
            }
            .os-modal-card.welcome-size {
                max-width: 800px;
            }
            .os-modal-card.share-size {
                max-width: 560px;
            }

            .os-close-btn {
                position: absolute;
                top: 14px;
                left: 14px;
                width: 36px;
                height: 36px;
                border-radius: 50%;
                background: #f1f5f9;
                border: 1px solid #cbd5e1;
                color: #334155;
                font-size: 17px;
                font-weight: 700;
                line-height: 1;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
                z-index: 10;
            }
            .os-close-btn:hover {
                background: #ef4444;
                color: #ffffff;
                border-color: #ef4444;
                transform: rotate(90deg);
            }

            .os-header {
                padding: 20px 26px 14px 56px;
                border-bottom: 1px solid #99f6e4;
                background: linear-gradient(180deg, #f0fdfa 0%, #ffffff 100%);
                position: relative;
                flex-shrink: 0;
            }
            .os-badge {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 4px 12px;
                border-radius: 9999px;
                font-size: 12.5px;
                font-weight: 800;
                background: #f0fdfa;
                color: #0f766e;
                border: 1px solid #99f6e4;
                margin-bottom: 8px;
            }
            .os-title {
                margin: 0 0 4px 0;
                font-size: 20px;
                font-weight: 900;
                color: #0f766e;
                line-height: 1.3;
            }
            .os-subtitle {
                margin: 0;
                font-size: 13.5px;
                color: #475569;
                line-height: 1.45;
            }

            .os-body {
                padding: 18px 26px;
                overflow-y: auto;
                -webkit-overflow-scrolling: touch;
                flex-grow: 1;
            }

            .os-guide-card {
                background: linear-gradient(135deg, #f0fdfa 0%, #ffffff 100%);
                border: 1px solid #99f6e4;
                border-radius: 14px;
                padding: 14px 16px;
                margin-bottom: 16px;
            }
            .os-guide-title {
                font-size: 14.5px;
                font-weight: 800;
                color: #0f766e;
                margin-bottom: 4px;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .os-guide-text {
                font-size: 13.5px;
                color: #334155;
                line-height: 1.55;
                margin: 0;
            }

            .os-acc-container {
                display: flex;
                flex-direction: column;
                gap: 10px;
                margin-bottom: 10px;
            }
            .os-acc-item {
                border: 1.5px solid #e2e8f0;
                background: #ffffff;
                border-radius: 14px;
                transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
                overflow: hidden;
                flex-shrink: 0;
            }
            .os-acc-item:hover {
                border-color: #99f6e4;
                background: #f0fdfa;
                box-shadow: 0 4px 14px rgba(13, 148, 136, 0.16);
            }
            .os-acc-item.open {
                border-color: #0d9488;
                box-shadow: 0 4px 18px rgba(13, 148, 136, 0.18);
                background: #ffffff;
            }
            .os-acc-header {
                width: 100%;
                background: none;
                border: none;
                padding: 13px 16px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                cursor: pointer;
                text-align: right;
                gap: 12px;
                font-family: inherit;
            }
            .os-acc-header-left {
                display: flex;
                align-items: center;
                gap: 12px;
                flex: 1;
                min-width: 0;
            }
            .os-acc-icon {
                font-size: 20px;
                width: 38px;
                height: 38px;
                border-radius: 10px;
                background: #f0fdfa;
                border: 1px solid #99f6e4;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .os-acc-header-text {
                flex: 1;
                min-width: 0;
            }
            .os-acc-name {
                font-size: 14.5px;
                font-weight: 800;
                color: #0f172a;
                line-height: 1.35;
                margin-bottom: 2px;
            }
            .os-acc-item.open .os-acc-name {
                color: #0f766e;
            }
            .os-acc-snippet {
                font-size: 12.5px;
                color: #64748b;
                line-height: 1.4;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .os-acc-chevron {
                font-size: 12px;
                color: #94a3b8;
                width: 28px;
                height: 28px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: transform 0.25s ease, color 0.2s ease, background 0.2s ease;
                flex-shrink: 0;
            }
            .os-acc-item.open .os-acc-chevron {
                transform: rotate(180deg);
                color: #0d9488;
                background: #f0fdfa;
            }

            .os-acc-content {
                display: none;
                padding: 0 18px 16px 18px;
                animation: osFadeInBackdrop 0.2s ease-out forwards;
            }
            .os-acc-item.open .os-acc-content {
                display: block;
            }
            .os-acc-desc {
                font-size: 13.5px;
                color: #0f172a;
                line-height: 1.65;
                padding-top: 12px;
                border-top: 1px dashed #99f6e4;
            }
            .os-acc-desc code {
                background: #f1f5f9;
                padding: 1px 5px;
                border-radius: 5px;
                font-size: 12px;
                color: #0f172a;
                direction: ltr;
                unicode-bidi: isolate;
            }
            .os-acc-tags {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin: 12px 0 8px 0;
            }
            .os-tag {
                font-size: 11.5px;
                font-weight: 700;
                background: #f0fdfa;
                color: #0f766e;
                border: 1px solid #99f6e4;
                padding: 2px 10px;
                border-radius: 9999px;
            }
            .os-acc-action-btn {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 12.5px;
                font-weight: 800;
                color: #ffffff;
                background: #0d9488;
                padding: 7px 14px;
                border-radius: 9px;
                text-decoration: none;
                margin-top: 6px;
                transition: background 0.15s ease, transform 0.15s ease;
            }
            .os-acc-action-btn:hover {
                background: #0f766e;
                transform: translateX(-2px);
            }

            .os-footer {
                padding: 14px 26px;
                border-top: 1px solid #e2e8f0;
                background: #f8fafc;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                flex-wrap: wrap;
                flex-shrink: 0;
            }
            .os-footer-notice {
                font-size: 12.5px;
                color: #475569;
                font-weight: 600;
                line-height: 1.45;
                flex: 1;
                min-width: 200px;
            }
            .os-btn-row {
                display: flex;
                gap: 8px;
                align-items: center;
            }
            .os-btn-primary {
                background: #0d9488;
                color: #ffffff;
                border: none;
                padding: 8px 18px;
                border-radius: 10px;
                font-size: 13.5px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                text-decoration: none;
                transition: background 0.15s ease, transform 0.15s ease;
            }
            .os-btn-primary:hover {
                background: #0f766e;
                transform: translateY(-1px);
            }
            .os-btn-secondary {
                background: #ffffff;
                border: 1.5px solid #cbd5e1;
                color: #334155;
                padding: 8px 14px;
                border-radius: 10px;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                text-decoration: none;
                transition: all 0.15s ease;
            }
            .os-btn-secondary:hover {
                background: #f1f5f9;
                border-color: #94a3b8;
            }
            .os-btn-success {
                background: #10b981 !important;
                border-color: #10b981 !important;
                color: #ffffff !important;
            }

            .os-share-box {
                background: #f0fdfa;
                border: 1.5px solid #99f6e4;
                border-radius: 14px;
                padding: 14px 16px;
                margin-bottom: 14px;
            }
            .os-share-text {
                margin: 0;
                font-size: 13.5px;
                color: #1e293b;
                line-height: 1.6;
                font-weight: 600;
            }
            .os-share-hub-card {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 14px;
                padding: 14px 16px;
                background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
                border: 1.5px solid #bbf7d0;
                border-radius: 14px;
                flex-wrap: wrap;
            }
            .os-hub-btn {
                padding: 8px 16px;
                background: #16a34a;
                color: #ffffff;
                text-decoration: none;
                border-radius: 10px;
                font-weight: 800;
                font-size: 13px;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                box-shadow: 0 4px 12px rgba(22, 163, 74, 0.25);
                white-space: nowrap;
                transition: background 0.15s ease, transform 0.15s ease;
            }
            .os-hub-btn:hover {
                background: #15803d;
                transform: translateY(-1px);
            }

            .os-toast {
                position: fixed;
                top: 24px;
                left: 50%;
                transform: translateX(-50%);
                background: #0f172a;
                color: #ffffff;
                padding: 11px 22px;
                border-radius: 9999px;
                font-size: 13.5px;
                font-weight: 700;
                display: flex;
                align-items: center;
                gap: 8px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
                border: 1px solid #0d9488;
                z-index: 100000;
                animation: osToastSlide 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            }

            @media (max-width: 640px) {
                .os-header {
                    padding: 18px 18px 12px 52px;
                }
                .os-title {
                    font-size: 17.5px;
                }
                .os-body {
                    padding: 14px 16px;
                }
                .os-footer {
                    padding: 12px 16px 16px 16px;
                }
                .os-btn-row {
                    flex-direction: column;
                    width: 100%;
                }
                .os-btn-primary, .os-btn-secondary {
                    width: 100%;
                }
            }
        `;
        document.head.appendChild(styleEl);
    }

    function showToast(message, emoji) {
        const existing = document.querySelector('.os-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = 'os-toast no-invert';
        toast.innerHTML = `<span>${emoji || '✅'}</span><span>${message}</span>`;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 3000);
    }

    function copyCourseLink(btnElement) {
        const handleSuccess = () => {
            showToast('הקישור הועתק ללוח: ' + COURSE_URL, '📋');
            if (btnElement) {
                const origHtml = btnElement.innerHTML;
                btnElement.classList.add('os-btn-success');
                btnElement.innerHTML = '<span>✓</span><span>הקישור הועתק!</span>';
                setTimeout(() => {
                    btnElement.classList.remove('os-btn-success');
                    btnElement.innerHTML = origHtml;
                }, 2200);
            }
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(COURSE_URL).then(handleSuccess).catch(() => {
                fallbackCopy(COURSE_URL, handleSuccess);
            });
        } else {
            fallbackCopy(COURSE_URL, handleSuccess);
        }
    }

    function fallbackCopy(text, callback) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.top = '-9999px';
        textArea.style.left = '-9999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            if (callback) callback();
        } catch (e) {
            showToast('הקישור הישיר: ' + text, '🔗');
        }
        document.body.removeChild(textArea);
    }

    function removeWelcomeModal() {
        if (activeWelcomeEscHandler) {
            document.removeEventListener('keydown', activeWelcomeEscHandler);
            activeWelcomeEscHandler = null;
        }
        const existing = document.getElementById('os-welcome-backdrop');
        if (existing) existing.remove();
    }

    function removeShareModal() {
        if (activeShareEscHandler) {
            document.removeEventListener('keydown', activeShareEscHandler);
            activeShareEscHandler = null;
        }
        const existing = document.getElementById('os-share-backdrop');
        if (existing) existing.remove();
    }

    function createWelcomeModal() {
        try { localStorage.setItem(STORAGE_KEYS.WELCOME_SHOWN, 'true'); } catch (e) {}

        injectStyles();
        removeWelcomeModal();

        const backdrop = document.createElement('div');
        backdrop.id = 'os-welcome-backdrop';
        backdrop.className = 'os-backdrop no-invert';

        backdrop.innerHTML = `
            <div class="os-modal-card welcome-size" role="dialog" aria-modal="true" aria-labelledby="os-welcome-title">
                <button type="button" class="os-close-btn" id="os-welcome-close-x" aria-label="סגור חלון">✕</button>

                <div class="os-header">
                    <div class="os-badge">
                        <span>⚙️</span>
                        <span>מדריך התמצאות ולמידה בקורס</span>
                    </div>
                    <h2 class="os-title" id="os-welcome-title">מערכות הפעלה (20594)</h2>
                    <p class="os-subtitle">מפת האתר העדכנית: פרקי הלימוד, סימולציות אינטראקטיביות, תרגול ומאגרי בחינות</p>
                </div>

                <div class="os-body">
                    <div class="os-guide-card">
                        <div class="os-guide-title">
                            <span>🧭</span>
                            <span>ברוכים הבאים! איך מפיקים את המקסימום מהאתר:</span>
                        </div>
                        <p class="os-guide-text">
                            כל אחד מ-5 הכלים והמרכזים מטה סגור ומסודר לנוחיותכם. לחצו על כל סעיף כדי לפתוח פירוט מלא ולקפוץ ישר לחלק הרלוונטי באתר:
                        </p>
                    </div>

                    <div class="os-acc-container">
                        <!-- פריט 1 (סגור בהתחלה) -->
                        <div class="os-acc-item" id="os-acc-1">
                            <button type="button" class="os-acc-header" onclick="window.__osToggleAcc(1)">
                                <div class="os-acc-header-left">
                                    <div class="os-acc-icon">📚</div>
                                    <div class="os-acc-header-text">
                                        <div class="os-acc-name">1. 10 פרקי הלימוד המלאים של הקורס</div>
                                        <div class="os-acc-snippet">כל 10 הפרקים ממבוא ועד xv6 וקונטיינרים, כולל מילון מושגים וכרטיסיות זיכרון בכל פרק</div>
                                    </div>
                                </div>
                                <div class="os-acc-chevron">▼</div>
                            </button>
                            <div class="os-acc-content">
                                <div class="os-acc-desc">
                                    כיסוי מלא של <strong>10 פרקי הלימוד</strong> (<code>chapter_1.html</code> עד <code>chapter_10.html</code>):
                (1) מבוא ומבנה מערכת ההפעלה, (2) מעבד ותהליכים (תזמון, חוטים וסנכרון), (3) ניהול זיכרון, (4) מערכות קבצים, (5) קלט/פלט (I/O), (6) קיפאון (Deadlock), (7) וירטואליזציה וענן, (8) מערכות מרובות מעבדים, (9) מנגנוני הגנה, ו-(10) לינוקס, xv6 וקונטיינרים.
                <br>בכל פרק משולבים גם מילון מושגים, כרטיסיות זיכרון אינטראקטיביות ושאלות חזרה ובעיות פתורות.
                                </div>
                                <div class="os-acc-tags">
                                    <span class="os-tag">10 פרקים מלאים</span>
                                    <span class="os-tag">לינוקס ו-xv6</span>
                                    <span class="os-tag">מילון וכרטיסיות זיכרון</span>
                                </div>
                                <a href="chapter_1.html" class="os-acc-action-btn">
                                    <span>כניסה לפרק 1: מבוא למערכות הפעלה</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 2 (סגור בהתחלה) -->
                        <div class="os-acc-item" id="os-acc-2">
                            <button type="button" class="os-acc-header" onclick="window.__osToggleAcc(2)">
                                <div class="os-acc-header-left">
                                    <div class="os-acc-icon">🌊</div>
                                    <div class="os-acc-header-text">
                                        <div class="os-acc-name">2. מעל 20 סימולטורים ומעבדות חיות</div>
                                        <div class="os-acc-snippet">מחזור הפסיקה, הגנת MMU, מתזמן תהליכים וקוואנטה, המתזמן הרשע, אלגוריתם הבנקאי ו-xv6</div>
                                    </div>
                                </div>
                                <div class="os-acc-chevron">▼</div>
                            </button>
                            <div class="os-acc-content">
                                <div class="os-acc-desc">
                                    הסימולטורים החיים הופכים מנגנוני מערכת מורכבים לברורים ומוחשיים:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>🎯 מה מודגם בקורס:</strong> מחזור חיי הפסיקה (Interrupt Flow), מרחב כתובות והגנת זיכרון MMU, מתזמן תהליכים (Scheduler) וטרייד-אוף גודל הקוואנטה, "המתזמן הרשע" (Race Condition באסמבלי), Thrashing והחלפת דפים, אלגוריתם הבנקאי ל-Deadlock ומעבדת xv6.</li>
                    <li><strong>💡 איך לתרגל:</strong> שנו פרמטרים, הזינו עומסים ומספר קוואנטה, והריצו צעד-אחר-צעד כדי לראות איפה נוצר Race Condition או Deadlock.</li>
                </ul>
                                </div>
                                <div class="os-acc-tags">
                                    <span class="os-tag">20+ סימולטורים</span>
                                    <span class="os-tag">MMU ותזמון</span>
                                    <span class="os-tag">המתזמן הרשע ו-xv6</span>
                                </div>
                                <a href="chapter_1.html" class="os-acc-action-btn">
                                    <span>לסימולטורים בפרק הראשון</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 3 (סגור בהתחלה) -->
                        <div class="os-acc-item" id="os-acc-3">
                            <button type="button" class="os-acc-header" onclick="window.__osToggleAcc(3)">
                                <div class="os-acc-header-left">
                                    <div class="os-acc-icon">🎯</div>
                                    <div class="os-acc-header-text">
                                        <div class="os-acc-name">3. שאלות ❓ בפרקים ומאגר 117 שאלות אמריקאיות</div>
                                        <div class="os-acc-snippet">שאלות הכוונה ❓ בסרגל הצד + דף תרגול של 117 שאלות אמריקאיות לפי נושא או כמות</div>
                                    </div>
                                </div>
                                <div class="os-acc-chevron">▼</div>
                            </button>
                            <div class="os-acc-content">
                                <div class="os-acc-desc">
                                    תרגול אינטראקטיבי המותאם למבנה הבחינה:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>❓ שאלות הכוונה בסרגל הצד:</strong> לצד תתי-הנושאים בכל פרק מוצמד כפתור ❓ לתרגול Active Recall וניתוח מסיחים.</li>
                    <li><strong>🎯 <a href="american_question.html" style="color: #0d9488; font-weight: 700; text-decoration: underline;">מאגר 117 שאלות אמריקאיות (american_question.html)</a>:</strong> תרגול לפי כמות שאלות אקראית (למשל סימולציית 20 שאלות) או לפי נושא ספציפי מהקורס עם מעקב ציון והסברים מפורטים.</li>
                </ul>
                                </div>
                                <div class="os-acc-tags">
                                    <span class="os-tag">117 שאלות אמריקאיות</span>
                                    <span class="os-tag">תרגול לפי נושא/כמות</span>
                                    <span class="os-tag">שאלות ❓ בפרקים</span>
                                </div>
                                <a href="american_question.html" class="os-acc-action-btn">
                                    <span>למאגר 117 השאלות האמריקאיות</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 4 (סגור בהתחלה) -->
                        <div class="os-acc-item" id="os-acc-4">
                            <button type="button" class="os-acc-header" onclick="window.__osToggleAcc(4)">
                                <div class="os-acc-header-left">
                                    <div class="os-acc-icon">📑</div>
                                    <div class="os-acc-header-text">
                                        <div class="os-acc-name">4. מדריך הכנה לבחינה ומאגר מבחנים 2020–2026</div>
                                        <div class="os-acc-snippet">מדריך הכנה לבחינה (exams_practice.html) + ארכיון מבחנים 2020–2026 עם שאלונים, מחברות ופתרונות</div>
                                    </div>
                                </div>
                                <div class="os-acc-chevron">▼</div>
                            </button>
                            <div class="os-acc-content">
                                <div class="os-acc-desc">
                                    שני מרכזי ההכנה לבחינה בקורס 20594:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>🧭 <a href="exams_practice.html" style="color: #0d9488; font-weight: 700; text-decoration: underline;">הכנה לבחינה — מאיפה מתחילים (exams_practice.html)</a>:</strong> סקירת חלוקת הבחינה ל-3 סוגי השאלות (אמריקאיות, שאלות קוד ושאלות פתוחות) וגישה נוחה לכל כלי התרגול.</li>
                    <li><strong>📁 <a href="exams_archive.html" style="color: #0d9488; font-weight: 700; text-decoration: underline;">מאגר מבחנים ופתרונות 2020–2026 (exams_archive.html)</a>:</strong> שאלוני בחינה, מחברות בחינה ופתרונות רשמיים ממועדי 2020 עד 2026, לצד גישה לתיקיית החומרים ב-Mega מדף הבית.</li>
                </ul>
                                </div>
                                <div class="os-acc-tags">
                                    <span class="os-tag">מבחני 2020–2026</span>
                                    <span class="os-tag">שאלונים, מחברות ופתרונות</span>
                                    <span class="os-tag">מדריך 3 סוגי שאלות</span>
                                </div>
                                <a href="exams_archive.html" class="os-acc-action-btn">
                                    <span>למאגר המבחנים 2020–2026</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>

                        <!-- פריט 5 (סגור בהתחלה) -->
                        <div class="os-acc-item" id="os-acc-5">
                            <button type="button" class="os-acc-header" onclick="window.__osToggleAcc(5)">
                                <div class="os-acc-header-left">
                                    <div class="os-acc-icon">📝</div>
                                    <div class="os-acc-header-text">
                                        <div class="os-acc-name">5. סיכום הקורס המקיף ועוזר AI מובנה</div>
                                        <div class="os-acc-snippet">סיכום פרקים 1–9 + הרחבות לינוקס, xv6 ו-Docker במחברת דיגיטלית + עוזר AI בכל דף</div>
                                    </div>
                                </div>
                                <div class="os-acc-chevron">▼</div>
                            </button>
                            <div class="os-acc-content">
                                <div class="os-acc-desc">
                                    כלי החזרה המסכמים לסיום הלמידה:
                <ul style="margin: 6px 0; padding-right: 18px; line-height: 1.6; font-size: 12.5px; color: #1e293b;">
                    <li><strong>📝 <a href="full_summary.html" style="color: #0d9488; font-weight: 700; text-decoration: underline;">סיכום הקורס המקיף (full_summary.html)</a>:</strong> מחברת דיגיטלית מסודרת המכסה את פרקים 1–9 בתוספת הרחבות לינוקס, xv6 ו-Docker.</li>
                    <li><strong>🤖 עוזר AI מובנה:</strong> זמין בכל עמוד באתר למענה מהיר על אלגוריתמי תזמון, סמפורים, דפים ומערכות קבצים.</li>
                </ul>
                                </div>
                                <div class="os-acc-tags">
                                    <span class="os-tag">סיכום פרקים 1–9 + xv6/Docker</span>
                                    <span class="os-tag">מחברת דיגיטלית</span>
                                    <span class="os-tag">עוזר AI מובנה</span>
                                </div>
                                <a href="full_summary.html" class="os-acc-action-btn">
                                    <span>לסיכום הקורס המקיף</span>
                                    <span>←</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="os-footer">
                    <div class="os-footer-notice">
                        💬 מכירים חברים שלומדים את הקורס? נשמח שתשתפו אותם בקישור הישיר לאתר.
                    </div>
                    <div class="os-btn-row">
                        <button type="button" class="os-btn-secondary" id="os-welcome-copy-btn">
                            📋 העתקת קישור לאתר
                        </button>
                        <button type="button" class="os-btn-primary" id="os-welcome-start-btn">
                            🚀 הבנתי, בואו נתחיל
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);

        const closeBtnX = document.getElementById('os-welcome-close-x');
        const startBtn = document.getElementById('os-welcome-start-btn');
        const copyBtn = document.getElementById('os-welcome-copy-btn');

        if (closeBtnX) closeBtnX.addEventListener('click', window.closeCourseWelcomeModal);
        if (startBtn) startBtn.addEventListener('click', window.closeCourseWelcomeModal);
        if (copyBtn) {
            copyBtn.addEventListener('click', function () {
                copyCourseLink(this);
            });
        }

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) window.closeCourseWelcomeModal();
        });

        activeWelcomeEscHandler = (e) => {
            if (e.key === 'Escape') window.closeCourseWelcomeModal();
        };
        document.addEventListener('keydown', activeWelcomeEscHandler);
    }

    function createShareModal() {
        injectStyles();
        removeShareModal();

        const backdrop = document.createElement('div');
        backdrop.id = 'os-share-backdrop';
        backdrop.className = 'os-backdrop no-invert';

        backdrop.innerHTML = `
            <div class="os-modal-card share-size" role="dialog" aria-modal="true" aria-labelledby="os-share-title">
                <button type="button" class="os-close-btn" id="os-share-close-x" aria-label="סגור חלון">✕</button>

                <div class="os-header">
                    <div class="os-badge">
                        <span>💙</span>
                        <span>לומדים ונהנים? עוזרים גם לחברים!</span>
                    </div>
                    <h2 class="os-title" id="os-share-title">נהנים מהלימוד במערכות הפעלה? שתפו והמליצו! 😊</h2>
                    <p class="os-subtitle">שיתוף קורס מערכות הפעלה (20594) ומאגר הקורסים החינמי</p>
                </div>

                <div class="os-body">
                    <div class="os-share-box">
                        <p class="os-share-text">מאגר הקורסים והסיכומים שלנו מתעדכן באופן שוטף לרווחת הסטודנטים. אם האתר עוזר לכם להבין תהליכים, סנכרון, ניהול זיכרון, Deadlocks ו-xv6 — נשמח שתשתפו את הקישור הישיר בקבוצות הקורס!</p>
                    </div>

                    <div style="background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 14px; padding: 12px 14px; margin-bottom: 14px;">
                        <label for="os-share-link-input" style="display: block; font-size: 13px; font-weight: 800; color: #0f172a; margin-bottom: 8px;">
                            📋 קישור ישיר לאתר (נטו קישור):
                        </label>
                        <div style="display: flex; gap: 8px; align-items: center;">
                            <input id="os-share-link-input" type="text" readonly value="https://operating-system-5l3.pages.dev/"
                                style="flex: 1; padding: 9px 12px; border: 1.5px solid #94a3b8; border-radius: 8px; font-size: 12.5px; background: #f8fafc; color: #0f172a; direction: ltr; text-align: left; font-family: monospace; font-weight: 600; outline: none;">
                            <button type="button" class="os-btn-primary" id="os-share-copy-btn" style="padding: 9px 15px; font-size: 13px; white-space: nowrap;">
                                <span>📋</span>
                                <span>העתק קישור</span>
                            </button>
                        </div>
                    </div>

                    <div class="os-share-hub-card">
                        <div style="flex: 1; min-width: 210px;">
                            <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: #166534;">
                                🌐 מחפשים קורסים נוספים במדעי המחשב ומתמטיקה?
                            </h4>
                            <p style="margin: 4px 0 0 0; font-size: 12.5px; color: #15803d; line-height: 1.45;">
                                כל 11 הקורסים בפורטל הראשי: מתמטיקה (אינפי 1–2, ליניארית 1–2), שפות תכנות, OOP, מודלים חישוביים, בינה מלאכותית, מערכות הפעלה, רשתות וסייבר!
                            </p>
                        </div>
                        <a href="https://all-the-courses.pages.dev/" target="_blank" rel="noopener noreferrer" class="os-hub-btn">
                            <span>למאגר הקורסים הראשי</span>
                            <span>←</span>
                        </a>
                    </div>
                </div>

                <div class="os-footer">
                    <div class="os-footer-notice">
                        הכל פתוח וחינמי לחלוטין לטובת כל הסטודנטים באוניברסיטה הפתוחה.
                    </div>
                    <div class="os-btn-row">
                        <button type="button" class="os-btn-secondary" id="os-share-dismiss-btn">
                            סגור חלון
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);

        const closeBtnX = document.getElementById('os-share-close-x');
        const dismissBtn = document.getElementById('os-share-dismiss-btn');
        const copyBtn = document.getElementById('os-share-copy-btn');

        if (closeBtnX) closeBtnX.addEventListener('click', window.closeCourseShareModal);
        if (dismissBtn) dismissBtn.addEventListener('click', window.closeCourseShareModal);
        if (copyBtn) {
            copyBtn.addEventListener('click', function () {
                const input = document.getElementById('os-share-link-input');
                if (input) {
                    input.select();
                    if (input.setSelectionRange) input.setSelectionRange(0, 99999);
                }
                copyCourseLink(this);
            });
        }

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) window.closeCourseShareModal();
        });

        activeShareEscHandler = (e) => {
            if (e.key === 'Escape') window.closeCourseShareModal();
        };
        document.addEventListener('keydown', activeShareEscHandler);
    }

    window.__osToggleAcc = function (index) {
        const item = document.getElementById(`os-acc-${index}`);
        if (!item) return;
        const isOpen = item.classList.contains('open');

        document.querySelectorAll('.os-acc-item').forEach(el => {
            if (el !== item) el.classList.remove('open');
        });

        if (isOpen) {
            item.classList.remove('open');
        } else {
            item.classList.add('open');
        }
    };

    window.showCourseWelcomeModal = function () {
        createWelcomeModal();
    };

    window.closeCourseWelcomeModal = function () {
        try { localStorage.setItem(STORAGE_KEYS.WELCOME_SHOWN, 'true'); } catch (e) {}
        if (activeWelcomeEscHandler) {
            document.removeEventListener('keydown', activeWelcomeEscHandler);
            activeWelcomeEscHandler = null;
        }
        const backdrop = document.getElementById('os-welcome-backdrop');
        if (!backdrop) return;
        backdrop.style.opacity = '0';
        backdrop.style.transition = 'opacity 0.22s ease';
        setTimeout(() => {
            if (backdrop.parentNode) backdrop.remove();
        }, 220);
    };

    window.showCourseShareModal = function () {
        createShareModal();
    };

    window.closeCourseShareModal = function () {
        try { localStorage.setItem(STORAGE_KEYS.SHARE_LAST_SHOWN, Date.now().toString()); } catch (e) {}
        if (activeShareEscHandler) {
            document.removeEventListener('keydown', activeShareEscHandler);
            activeShareEscHandler = null;
        }
        const backdrop = document.getElementById('os-share-backdrop');
        if (!backdrop) return;
        backdrop.style.opacity = '0';
        backdrop.style.transition = 'opacity 0.22s ease';
        setTimeout(() => {
            if (backdrop.parentNode) backdrop.remove();
        }, 220);
    };


    function isChromeExtPopupBlocking() {
        try {
            if (window.__chromeExtPopupShownThisLoad === true) return true;
            const extEl = document.getElementById('modal-chrome-extension');
            return !!(extEl && !extEl.classList.contains('hidden'));
        } catch (e) {
            return false;
        }
    }

    function evaluateTriggers() {
        try {
            if (!isMainPage()) return;
            if (!isStorageAvailable()) return;

            const now = Date.now();
            let firstVisitTs = parseInt(localStorage.getItem(STORAGE_KEYS.FIRST_VISIT) || '0', 10);
            if (!firstVisitTs || isNaN(firstVisitTs)) {
                firstVisitTs = now;
                localStorage.setItem(STORAGE_KEYS.FIRST_VISIT, firstVisitTs.toString());
            }

            // מניעת התנגשות: אם הודעת תוסף ה-Chrome מוצגת/מתוכננת בכניסה זו, דחה את המודאל לכניסה הבאה
            if (isChromeExtPopupBlocking()) return;

            const welcomeShown = localStorage.getItem(STORAGE_KEYS.WELCOME_SHOWN) === 'true';

            // תרחיש 1: כניסה ראשונה אי-פעם לעמוד הראשי של האתר בלבד
            if (!welcomeShown) {
                window.__courseModalScheduledThisLoad = true;
                setTimeout(() => {
                    if (isChromeExtPopupBlocking()) return;
                    try { localStorage.setItem(STORAGE_KEYS.WELCOME_SHOWN, 'true'); } catch (e) {}
                    createWelcomeModal();
                }, 800);
                return;
            }

            // תרחיש 2: משתמש חוזר (לאחר 24 שעות ומחזורי כל 5 ימים) - בעמוד הראשי בלבד
            const timeSinceFirstVisit = now - firstVisitTs;
            const lastShareTs = parseInt(localStorage.getItem(STORAGE_KEYS.SHARE_LAST_SHOWN) || '0', 10);

            if (timeSinceFirstVisit >= ONE_DAY_MS) {
                const timeSinceLastShare = now - lastShareTs;
                if (!lastShareTs || isNaN(lastShareTs) || timeSinceLastShare >= FIVE_DAYS_MS) {
                    window.__courseModalScheduledThisLoad = true;
                    setTimeout(() => {
                        if (isChromeExtPopupBlocking()) return;
                        try { localStorage.setItem(STORAGE_KEYS.SHARE_LAST_SHOWN, Date.now().toString()); } catch (e) {}
                        createShareModal();
                    }, 1200);
                }
            }
        } catch (e) {
            console.error('[osModals] Error evaluating triggers:', e);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', evaluateTriggers);
    } else {
        evaluateTriggers();
    }
})();

(function () {
    'use strict';

    const CHAPTERS = [
        { num: 1, file: 'chapter_1.html', title: 'מבוא' },
        { num: 2, file: 'chapter_2.html', title: 'תהליכים ותהליכונים' },
        { num: 3, file: 'chapter_3.html', title: 'ניהול זיכרון' },
        { num: 4, file: 'chapter_4.html', title: 'מערכת קבצים' },
        { num: 5, file: 'chapter_5.html', title: 'קלט ופלט' },
        { num: 6, file: 'chapter_6.html', title: 'קיפאון' },
        { num: 7, file: 'chapter_7.html', title: 'וירטואליזציה וענן' },
        { num: 8, file: 'chapter_8.html', title: 'מערכות מרובות מעבדים' },
        { num: 9, file: 'chapter_9.html', title: 'נספח - מעט על בטיחות' },
        { num: 10, file: 'chapter_10.html', title: 'לינוקס, xv6 ו-DOCKER' }
    ];

    function detectChapterNum() {
        const pathMatch = window.location.pathname.match(/chapter_(\d+)/i);
        if (pathMatch) {
            const num = parseInt(pathMatch[1], 10);
            if (num >= 1 && num <= 10) return num;
        }
        const titleMatch = document.title.match(/פרק\s*(\d+)/);
        if (titleMatch) {
            const num = parseInt(titleMatch[1], 10);
            if (num >= 1 && num <= 10) return num;
        }
        return null;
    }

    function getChapterMeta(num) {
        return CHAPTERS.find(c => c.num === num) || null;
    }

    function getTabTitle(tabEl) {
        const heading = tabEl.querySelector('h1, h2, h3');
        return heading ? heading.textContent.trim() : '';
    }

    function openSubTab(tabEl, chapterNum) {
        const targetId = (chapterNum === 5 || chapterNum === 6)
            ? tabEl.id.replace(/^tab-/, '')
            : tabEl.id;

        if (typeof window.showTab === 'function') {
            window.showTab(targetId);
        }

        const mainEl = document.querySelector('main');
        if (mainEl) {
            mainEl.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    function initChapterNavigation() {
        const chapterNum = detectChapterNum();

        const tabs = [];
        const seenIds = new Set();
        document.querySelectorAll('.tab-content').forEach(el => {
            const id = el.id;
            if (id && !seenIds.has(id)) {
                seenIds.add(id);
                tabs.push(el);
            }
        });

        if (tabs.length === 0) return;

        const prevClass = 'nav-btn-prev flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 transition-all duration-200 shadow-sm text-sm cursor-pointer no-underline';
        const nextClass = 'nav-btn-next flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-white font-medium hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-500/20 active:scale-[0.98] transition-all duration-200 shadow-sm text-sm cursor-pointer no-underline';

        const prevSvg = '<svg class="w-4 h-4 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>';
        const nextSvg = '<svg class="w-4 h-4 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>';

        tabs.forEach((tab, index) => {
            tab.querySelectorAll('.chapter-sub-nav').forEach(existing => existing.remove());

            const navContainer = document.createElement('div');
            navContainer.className = 'chapter-sub-nav flex justify-between items-center gap-4 mt-12 pt-6 border-t border-slate-200';

            // Previous Button (Right side in RTL — gray/white)
            let prevEl;
            if (index > 0) {
                const prevTab = tabs[index - 1];
                prevEl = document.createElement('button');
                prevEl.type = 'button';
                prevEl.onclick = () => openSubTab(prevTab, chapterNum);
                prevEl.className = prevClass;
                const prevTitle = getTabTitle(prevTab);
                if (prevTitle) prevEl.title = prevTitle;
                prevEl.innerHTML = prevSvg + '<span>הקודם</span>';
            } else if (chapterNum && chapterNum > 1) {
                const prevCh = getChapterMeta(chapterNum - 1);
                prevEl = document.createElement('a');
                prevEl.href = prevCh ? prevCh.file : ('chapter_' + (chapterNum - 1) + '.html');
                prevEl.className = prevClass;
                if (prevCh) prevEl.title = 'פרק ' + prevCh.num + ': ' + prevCh.title;
                prevEl.innerHTML = prevSvg + '<span>פרק הקודם</span>';
            } else {
                prevEl = document.createElement('a');
                prevEl.href = 'index.html';
                prevEl.className = prevClass;
                prevEl.title = 'חזרה לתוכן העניינים';
                prevEl.innerHTML = prevSvg + '<span>לדף הראשי</span>';
            }
            navContainer.appendChild(prevEl);

            // Next Button (Left side in RTL — blue)
            let nextEl;
            if (index < tabs.length - 1) {
                const nextTab = tabs[index + 1];
                nextEl = document.createElement('button');
                nextEl.type = 'button';
                nextEl.onclick = () => openSubTab(nextTab, chapterNum);
                nextEl.className = nextClass;
                const nextTitle = getTabTitle(nextTab);
                if (nextTitle) nextEl.title = nextTitle;
                nextEl.innerHTML = '<span>הבא</span>' + nextSvg;
            } else if (chapterNum && chapterNum < 10) {
                const nextCh = getChapterMeta(chapterNum + 1);
                nextEl = document.createElement('a');
                nextEl.href = nextCh ? nextCh.file : ('chapter_' + (chapterNum + 1) + '.html');
                nextEl.className = nextClass;
                if (nextCh) nextEl.title = 'פרק ' + nextCh.num + ': ' + nextCh.title;
                nextEl.addEventListener('click', function () {
                    try {
                        localStorage.removeItem('activeTab_ch' + (chapterNum + 1));
                    } catch (e) { /* ignore storage errors */ }
                });
                nextEl.innerHTML = '<span>פרק הבא</span>' + nextSvg;
            } else {
                nextEl = document.createElement('a');
                nextEl.href = 'index.html';
                nextEl.className = nextClass;
                nextEl.title = 'סיימת את כל הפרקים! חזרה לדף הראשי';
                nextEl.innerHTML = '<span>חזרה לתפריט הראשי</span>' + nextSvg;
            }
            navContainer.appendChild(nextEl);

            tab.appendChild(navContainer);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initChapterNavigation);
    } else {
        initChapterNavigation();
    }
})();

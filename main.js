document.addEventListener('DOMContentLoaded', () => {
    // Menú del teléfono: una viga entra de lado, pega contra el borde y
    // después caen los enlaces. Todo lo arma este archivo, así las 8 páginas
    // no copian HTML extra.
    const hamburger = document.querySelector('.hamburger');
    const navLinks = document.querySelector('.nav-links');

    if (hamburger && navLinks) {
        const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');

        // La viga (solo decoración: los lectores de pantalla no la anuncian).
        const viga = document.createElement('li');
        viga.className = 'nav-viga';
        viga.setAttribute('aria-hidden', 'true');
        viga.innerHTML =
            '<span class="nav-viga-perfil"></span>' +
            '<span class="nav-chispas"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>';
        navLinks.prepend(viga);

        // Contacto y WhatsApp al pie del menú (en el teléfono el botón
        // "Contacto" de la barra no cabe y quedaba fuera del menú).
        const pie = document.createElement('li');
        pie.className = 'nav-pie';
        pie.innerHTML =
            '<a href="https://wa.me/5219512283263" target="_blank" rel="noopener" class="nav-pie-wa">' +
            '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Cotizar por WhatsApp</a>' +
            '<a href="contacto.html" class="nav-pie-contacto">Contacto</a>';
        navLinks.append(pie);

        // Numerar los enlaces para escalonar su entrada.
        navLinks.querySelectorAll(':scope > li:not(.nav-viga):not(.nav-pie)').forEach((li, i) => {
            li.style.setProperty('--i', i);
        });

        // En computadora: la viga corre bajo la barra y pega contra la
        // orilla solo al entrar al sitio (si viene de otra página del sitio,
        // ya la vio). No guarda nada en el navegador.
        const navbar = document.querySelector('.navbar');
        if (navbar) {
            const vigaBarra = document.createElement('div');
            vigaBarra.className = 'barra-viga';
            vigaBarra.setAttribute('aria-hidden', 'true');
            vigaBarra.innerHTML = '<span class="barra-viga-perfil"></span><span class="nav-chispas"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>';
            navbar.appendChild(vigaBarra);
            let deAqui = false;
            try { deAqui = document.referrer && new URL(document.referrer).host === location.host; } catch (e) {}
            if (!deAqui && !sinMovimiento.matches) navbar.classList.add('barra-entra');
        }

        const velo = document.createElement('div');
        velo.className = 'nav-velo';
        document.body.appendChild(velo);

        let cierre;
        function abrir() {
            clearTimeout(cierre);
            navLinks.classList.remove('cerrando');
            navLinks.classList.add('active');
            document.body.classList.add('menu-abierto');
            hamburger.setAttribute('aria-expanded', 'true');
            hamburger.setAttribute('aria-label', 'Cerrar menú');
        }
        function cerrar() {
            if (!navLinks.classList.contains('active')) return;
            hamburger.setAttribute('aria-expanded', 'false');
            hamburger.setAttribute('aria-label', 'Abrir menú');
            document.body.classList.remove('menu-abierto');
            if (sinMovimiento.matches) { navLinks.classList.remove('active'); return; }
            navLinks.classList.add('cerrando');
            cierre = setTimeout(() => navLinks.classList.remove('active', 'cerrando'), 220);
        }

        hamburger.addEventListener('click', () => {
            navLinks.classList.contains('active') && !navLinks.classList.contains('cerrando') ? cerrar() : abrir();
        });
        velo.addEventListener('click', cerrar);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
        navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', cerrar));
    }

    // ── El acero en más lugares ──
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Chispazo: chispas que salen de un punto de la pantalla. Lo usan el
    // catálogo (al agregar a la cotización) y la página de gracias.
    window.chispazo = function (el, lado) {
        if (quieto || !el) return;
        const r = el.getBoundingClientRect();
        const c = document.createElement('span');
        c.className = 'chispazo';
        c.style.left = (window.scrollX + (lado === 'derecha' ? r.right - 6 : r.left + r.width / 2)) + 'px';
        c.style.top = (window.scrollY + r.top + r.height / 2) + 'px';
        let html = '';
        for (let k = 0; k < 12; k++) {
            const ang = (k / 12) * Math.PI * 2 + Math.random() * .4;
            const dist = 40 + Math.random() * 50;
            const x = Math.cos(ang) * dist, y = Math.sin(ang) * dist;
            html += '<i style="--x:' + x.toFixed(0) + 'px;--y:' + y.toFixed(0) + 'px;--r:' +
                (ang * 180 / Math.PI + 180).toFixed(0) + 'deg;--d:' + (Math.random() * .08).toFixed(2) + 's"></i>';
        }
        c.innerHTML = html;
        document.body.appendChild(c);
        el.classList.remove('golpe'); void el.offsetWidth; el.classList.add('golpe');
        setTimeout(() => c.remove(), 900);
    };

    // Títulos: el cordón de soldadura se dibuja al llegar a ellos.
    const titulos = document.querySelectorAll('.section-title');
    if ('IntersectionObserver' in window) {
        const obsTit = new IntersectionObserver(entries => {
            entries.forEach(e => {
                if (e.isIntersecting) { e.target.classList.add('soldado'); obsTit.unobserve(e.target); }
            });
        }, { threshold: 0.6 });
        titulos.forEach(t => { t.classList.add('soldar'); obsTit.observe(t); });
    }

    // Barra de números del inicio: cuentan hacia arriba al aparecer.
    const numeros = document.querySelectorAll('.sbar-num');
    if (numeros.length && !quieto && 'IntersectionObserver' in window) {
        const obsNum = new IntersectionObserver(entries => {
            entries.forEach(e => {
                if (!e.isIntersecting) return;
                obsNum.unobserve(e.target);
                const el = e.target, final = el.textContent.trim();
                const m = final.match(/^(\D*)([\d,]+)(\D*)$/);
                if (!m) return;
                const meta = parseInt(m[2].replace(/,/g, ''), 10), t0 = performance.now(), dur = 1300;
                (function paso(t) {
                    const k = Math.min(1, (t - t0) / dur), v = Math.round(meta * (1 - Math.pow(1 - k, 3)));
                    el.textContent = m[1] + v.toLocaleString('en-US') + m[3];
                    if (k < 1) requestAnimationFrame(paso); else el.textContent = final;
                })(t0);
            });
        }, { threshold: 0.5 });
        numeros.forEach(n => obsNum.observe(n));
    }

    // Página de gracias: el título llega con un golpe de chispas.
    const titGracias = document.querySelector('body.pagina-gracias .section-title');
    if (titGracias) setTimeout(() => window.chispazo(titGracias), 350);

    // Scroll animation for sections
    const fadeElements = document.querySelectorAll('.fade-in');

    const appearOptions = {
        threshold: 0.05,
        rootMargin: "0px"
    };

    const appearOnScroll = new IntersectionObserver(function(entries, observer) {
        entries.forEach(entry => {
            if (!entry.isIntersecting) {
                return;
            } else {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, appearOptions);

    fadeElements.forEach(element => {
        appearOnScroll.observe(element);
    });

    // Fallback: si después de 800ms algún elemento sigue invisible, lo muestra
    setTimeout(() => {
        fadeElements.forEach(el => el.classList.add('visible'));
    }, 800);

    // Navbar scroll shadow
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        window.addEventListener('scroll', () => {
            navbar.classList.toggle('scrolled', window.scrollY > 40);
        }, { passive: true });
    }

    // Hero Carousel
    const slides = document.querySelectorAll('.carousel-slide');
    const dots   = document.querySelectorAll('.carousel-dot');
    if (slides.length > 1) {
        let current = 0;
        let timer;

        function goTo(idx) {
            slides[current].classList.remove('active');
            dots[current]?.classList.remove('active');
            current = (idx + slides.length) % slides.length;
            slides[current].classList.add('active');
            dots[current]?.classList.add('active');
        }

        function next() { goTo(current + 1); }
        function prev() { goTo(current - 1); }

        function startTimer() {
            clearInterval(timer);
            timer = setInterval(next, 5000);
        }

        document.querySelector('.carousel-next')?.addEventListener('click', () => { next(); startTimer(); });
        document.querySelector('.carousel-prev')?.addEventListener('click', () => { prev(); startTimer(); });
        dots.forEach(dot => {
            dot.addEventListener('click', () => { goTo(+dot.dataset.idx); startTimer(); });
        });

        startTimer();
    }
});

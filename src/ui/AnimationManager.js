export class AnimationManager {
    static apply3DTilt(element, maxDeg = 15) {
        const handleMove = (e) => {
            const rect = element.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width;
            const y = (e.clientY - rect.top) / rect.height;
            const rotateY = (x - 0.5) * maxDeg * 2;
            const rotateX = (0.5 - y) * maxDeg * 2;
            element.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`;
            element.style.transition = 'transform 0.1s ease-out';
        };

        const handleLeave = () => {
            element.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) scale(1)';
            element.style.transition = 'transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)';
        };

        element.addEventListener('mousemove', handleMove);
        element.addEventListener('mouseleave', handleLeave);
        return () => {
            element.removeEventListener('mousemove', handleMove);
            element.removeEventListener('mouseleave', handleLeave);
        };
    }

    static smoothNumber(element, target, duration = 400) {
        const start = parseFloat(element.dataset.current || 0);
        const startTime = performance.now();
        const step = (now) => {
            const progress = Math.min((now - startTime) / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3); // easeOutCubic
            const current = start + (target - start) * ease;
            element.textContent = current.toFixed(0);
            element.dataset.current = current;
            if (progress < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    static fadeIn(el, delay = 0) {
        el.style.opacity = '0';
        el.style.transform = 'translateY(10px)';
        setTimeout(() => {
            el.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
        }, delay);
    }
}
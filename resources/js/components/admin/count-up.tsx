import { useEffect, useRef, useState } from 'react';

/**
 * A figure that counts to its value: from zero when it first appears, then from
 * the old value whenever it changes. Takes the value already formatted
 * ("₱12,450", "64%", "1,208") and animates only the number inside it, keeping
 * the prefix, suffix, separators and decimals. Screen readers get the final
 * value only; reduced motion shows it at once.
 */
const NUMBER = /-?\d[\d,]*(\.\d+)?/;
const DURATION = 280;

function parse(text: string): { value: number; decimals: number } | null {
    const match = text.match(NUMBER);

    if (!match) {
        return null;
    }

    return {
        value: Number(match[0].replace(/,/g, '')),
        decimals: match[1] ? match[1].length - 1 : 0,
    };
}

function render(text: string, value: number, decimals: number): string {
    const shown = value.toLocaleString('en-PH', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        useGrouping: text.includes(','),
    });

    return text.replace(NUMBER, shown);
}

export function CountUp({ value }: { value: string | number }) {
    const text = String(value);
    const [shown, setShown] = useState(() => {
        const target = parse(text);

        return target ? render(text, 0, target.decimals) : text;
    });
    const from = useRef(0);

    useEffect(() => {
        const target = parse(text);

        if (
            !target ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            setShown(text);

            return;
        }

        const start = performance.now();
        const begin = from.current;
        let frame = 0;

        const step = (now: number) => {
            const t = Math.min(1, (now - start) / DURATION);
            // Ease out: most of the distance is covered early, then it settles.
            const eased = 1 - Math.pow(1 - t, 3);
            setShown(
                t === 1
                    ? text
                    : render(
                          text,
                          begin + (target.value - begin) * eased,
                          target.decimals,
                      ),
            );

            if (t < 1) {
                frame = requestAnimationFrame(step);
            }
        };

        frame = requestAnimationFrame(step);
        from.current = target.value;

        return () => cancelAnimationFrame(frame);
    }, [text]);

    return (
        <>
            <span aria-hidden>{shown}</span>
            <span className="sr-only">{text}</span>
        </>
    );
}

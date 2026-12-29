import type { Move, Piece, Squares } from "@primechess/chess-lib";
import { gsap } from "gsap";

export function usePieceAnimation(
    boardEl: Ref<HTMLElement | null>,
    getSquares: () => Squares,
    getActiveMove: () => Move | null,
) {
    const { isPieceAnimationEnabled } = useSettings();
    let drop: { from: string; x: number; y: number } | null = null;

    function animateDrop(from: string): void {
        const position = getCell(from)?.querySelector("img")?.getBoundingClientRect();
        if (!position) return;

        drop = { from, x: position.x, y: position.y };
        setTimeout(() => {
            drop = null;
        });
    }

    function isSamePiece(a: Piece | null | undefined, b: Piece | null | undefined): boolean {
        return a?.name === b?.name && a?.color === b?.color;
    }

    function getCell(square: string): HTMLElement | null {
        return boardEl.value?.querySelector<HTMLElement>(`[data-square="${square}"]`) ?? null;
    }

    function getDistance(a: HTMLElement, b: HTMLElement): number {
        return Math.hypot(a.offsetLeft - b.offsetLeft, a.offsetTop - b.offsetTop);
    }

    function slide(to: HTMLElement, x: number, y: number, duration: number): void {
        const piece = to.querySelector("img");
        if (!piece) return;

        gsap.set(piece, { x, y, zIndex: 10, overwrite: true });
        requestAnimationFrame(() => {
            gsap.to(piece, {
                x: 0,
                y: 0,
                duration,
                ease: "power2.out",
                overwrite: true,
                clearProps: "transform,zIndex",
            });
        });
    }

    watch(
        () => ({ ...getSquares() }),
        (squares, previousSquares) => {
            if (!isPieceAnimationEnabled()) return;
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

            const names: string[] = [...new Set([...Object.keys(squares), ...Object.keys(previousSquares)])];
            const changed: string[] = names.filter((name) => !isSamePiece(squares[name], previousSquares[name]));
            const origins = new Set<string>(changed.filter((name) => previousSquares[name]));
            const move: Move | null = getActiveMove();

            for (const target of changed.filter((name) => squares[name])) {
                const targetCell = getCell(target);
                if (!targetCell) continue;

                const candidates = [...origins]
                    .filter((name) => isSamePiece(previousSquares[name], squares[target]))
                    .map((name) => ({ name, cell: getCell(name) }))
                    .filter((candidate): candidate is { name: string; cell: HTMLElement } => candidate.cell !== null)
                    .sort((a, b) => getDistance(a.cell, targetCell) - getDistance(b.cell, targetCell));

                const isPromotion: boolean = move?.toSquare === target && origins.has(move.fromSquare);
                const origin: string | undefined = candidates[0]?.name ?? (isPromotion ? move?.fromSquare : undefined);
                const originCell = origin ? getCell(origin) : null;

                if (!origin || !originCell) continue;

                origins.delete(origin);

                if (origin === drop?.from) {
                    const { x, y } = targetCell.getBoundingClientRect();
                    slide(targetCell, drop.x - x, drop.y - y, 0.14);
                } else {
                    const x: number = originCell.offsetLeft - targetCell.offsetLeft;
                    const y: number = originCell.offsetTop - targetCell.offsetTop;
                    slide(targetCell, x, y, 0.28);
                }
            }
        },
        { flush: "post" },
    );

    return { animateDrop };
}

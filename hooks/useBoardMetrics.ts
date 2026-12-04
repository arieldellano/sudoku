'use client';

// Fits the 9x9 board to the viewport: the cell size (and derived font sizes)
// is whatever square fits in the space the board actually has — the card's
// content box, minus the chrome (header, numpad, status), the gaps and the
// paddings — instead of a guessed constant. The board's fixed structure is
// 9 cells + 6 cell-gaps (2px) + 2 box-gaps (4px) = 9c + 20.

import { useCallback, useEffect, useState } from 'react';
import type { RefObject } from 'react';

const STRUCTURE = 20; // px of gaps inside the 9c board (see globals.css)
const MIN_CELL = 26;
const MAX_CELL = 46;
const MAX_WIDTH = 560; // matches the previous cap; wide screens keep a tidy board

function px(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

export function useBoardMetrics(
  measureChrome: () => number,
  cardRef: RefObject<HTMLElement | null>
) {
  const [cellPx, setCellPx] = useState(38);

  const recompute = useCallback(() => {
    const card = cardRef.current;
    const app = card?.parentElement ?? null;
    if (!card || !app) return;

    const body = document.body;
    const bodyStyle = getComputedStyle(body);
    const bodyPadX = px(bodyStyle.paddingLeft) + px(bodyStyle.paddingRight);
    const bodyPadY = px(bodyStyle.paddingTop) + px(bodyStyle.paddingBottom);

    const appStyle = getComputedStyle(app);
    const appGaps = px(appStyle.gap) * Math.max(0, app.children.length - 1);

    const cardStyle = getComputedStyle(card);
    const cardGaps = px(cardStyle.gap) * Math.max(0, card.children.length - 1);
    const cardPadX = px(cardStyle.paddingLeft) + px(cardStyle.paddingRight);
    const cardPadY = px(cardStyle.paddingTop) + px(cardStyle.paddingBottom);

    const container = card.querySelector('.board-container');
    const containerStyle = container ? getComputedStyle(container) : null;
    const containerPadX = containerStyle ? px(containerStyle.paddingLeft) + px(containerStyle.paddingRight) : 0;
    const containerPadY = containerStyle ? px(containerStyle.paddingTop) + px(containerStyle.paddingBottom) : 0;

    const chrome = measureChrome();
    const availH = window.innerHeight - bodyPadY - appGaps - cardPadY - cardGaps - containerPadY - chrome;
    const availW = Math.min(window.innerWidth - bodyPadX - cardPadX - containerPadX, MAX_WIDTH);
    const cell = Math.floor((Math.min(availW, availH) - STRUCTURE) / 9);
    setCellPx((prev) => {
      const next = Math.max(MIN_CELL, Math.min(MAX_CELL, cell));
      return next === prev ? prev : next;
    });
  }, [measureChrome, cardRef]);

  useEffect(() => {
    recompute();
    window.addEventListener('resize', recompute);
    const card = cardRef.current;
    const observer = new ResizeObserver(recompute);
    if (card) observer.observe(card);
    return () => {
      window.removeEventListener('resize', recompute);
      observer.disconnect();
    };
  }, [recompute, cardRef]);

  return {
    cellPx,
    fontSize: Math.round(cellPx * 0.5),
    noteSize: Math.max(7, Math.round(cellPx * 0.23)),
  };
}

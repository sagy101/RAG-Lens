"""
Capture screenshots of all RAG Lens pipeline tabs for the README.

Requires: pip install playwright && playwright install chromium
Usage:   python scripts/screenshot.py
         (frontend on :5174 and backend on :8000 must already be running)

Captures: ingest.png, ingest_anim.png, search.png, search_semantic.png, rerank.png, context.png, answer.png
"""

import asyncio
import os
import sys


async def main():
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        print("Install playwright first: pip install playwright && playwright install chromium")
        sys.exit(1)

    out_dir = os.path.join(os.path.dirname(__file__), "..", "screenshots")
    os.makedirs(out_dir, exist_ok=True)

    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 1440, "height": 900})

        print("Navigating to app...")
        await page.goto("http://localhost:5174", wait_until="networkidle")
        await asyncio.sleep(2)

        # --- 1. Ingest tab (empty state) ---
        print("Capturing Ingest tab...")
        await page.screenshot(
            path=os.path.join(out_dir, "ingest.png"), full_page=False
        )
        print("  -> ingest.png")

        # --- 2. Load demo corpus and wait for animation ---
        print("Loading demo corpus...")
        load_btn = page.locator("button", has_text="Load Demo")
        if await load_btn.count() > 0:
            await load_btn.first.click()
            # Wait for ingestion animation to play for a few docs
            await asyncio.sleep(8)
            await page.screenshot(
                path=os.path.join(out_dir, "ingest_anim.png"), full_page=False
            )
            print("  -> ingest_anim.png")

            # Wait for "Skip Animation" button to appear (API done), then click it
            try:
                skip_btn = page.locator("button", has_text="Skip Animation")
                await skip_btn.wait_for(timeout=120000)
                await asyncio.sleep(1)
                await skip_btn.click()
            except Exception:
                pass
            await asyncio.sleep(2)

        # --- 3. Fill in a query and run RAG ---
        print("Running RAG pipeline...")
        # Click a prompt preset
        preset_btn = page.locator("button", has_text="Product spec")
        if await preset_btn.count() > 0:
            await preset_btn.first.click()
            await asyncio.sleep(0.5)

        # Enable reranker (click the toggle switch area)
        reranker_btn = page.locator("button", has_text="Cross-Encoder Reranker")
        if await reranker_btn.count() > 0:
            await reranker_btn.first.click()
            await asyncio.sleep(0.3)

        # Click Run RAG Pipeline
        run_btn = page.locator("button", has_text="Run RAG Pipeline")
        if await run_btn.count() > 0:
            await run_btn.first.click()

        # Wait for results
        await asyncio.sleep(8)

        # --- 4. Search tab ---
        print("Capturing Search tab...")
        search_tab = page.locator("button", has_text="Retrieve")
        if await search_tab.count() > 0:
            await search_tab.first.click()
            await asyncio.sleep(1)
        await page.screenshot(
            path=os.path.join(out_dir, "search.png"), full_page=False
        )
        print("  -> search.png")

        # Capture semantic view
        sem_btn = page.locator("button", has_text="Semantic")
        if await sem_btn.count() > 0:
            await sem_btn.first.click()
            await asyncio.sleep(1)
            await page.screenshot(
                path=os.path.join(out_dir, "search_semantic.png"), full_page=False
            )
            print("  -> search_semantic.png")

        # --- 5. Rerank tab ---
        print("Capturing Rerank tab...")
        rerank_tab = page.locator("button", has_text="Rerank")
        if await rerank_tab.count() > 0:
            await rerank_tab.first.click()
            await asyncio.sleep(1.5)
        await page.screenshot(
            path=os.path.join(out_dir, "rerank.png"), full_page=False
        )
        print("  -> rerank.png")

        # --- 6. Context tab ---
        print("Capturing Context tab...")
        ctx_tab = page.locator("button", has_text="Context")
        if await ctx_tab.count() > 0:
            await ctx_tab.first.click()
            await asyncio.sleep(1.5)
        await page.screenshot(
            path=os.path.join(out_dir, "context.png"), full_page=False
        )
        print("  -> context.png")

        # --- 7. Answer tab ---
        print("Capturing Answer tab...")
        ans_tab = page.locator("button", has_text="Answer")
        if await ans_tab.count() > 0:
            await ans_tab.first.click()
            await asyncio.sleep(1.5)
        await page.screenshot(
            path=os.path.join(out_dir, "answer.png"), full_page=False
        )
        print("  -> answer.png")

        await browser.close()
        print(f"\nAll screenshots saved to {out_dir}/")


if __name__ == "__main__":
    asyncio.run(main())

# vert.nyc snake bot

plays the snake game on [vert.nyc](https://vert.nyc) automatically. uses bfs to find food, checks if eating is safe by simulating the move, chases tail as fallback.

## console

1. go to **https://vert.nyc**, press **C** for the snake page
2. open devtools console (`F12`)
3. paste `snake_bot.js` and hit enter

stop with `clearInterval(window._snakeBotInterval)`

## python (automated)

```bash
pip install playwright
playwright install chromium
python snake_bot.py
```

opens a browser, navigates to the game, injects the bot, and lets it run.

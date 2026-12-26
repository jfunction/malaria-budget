# The Malaria Budget

A co-operative classroom game about malaria policy. Teams of three or four run a fictional national malaria programme for four years, with one shared laptop and a private brief on each phone. Play takes about an hour, plus discussion.

`index.html` is the whole game. It needs no server, accounts or installation, and it saves progress only in the player's own browser.

**All costs and effect sizes are placeholders.** They were chosen to behave plausibly and are not evidence about any real country.

## Changing the game

- `engine.js` holds the rules and the malaria model.
- `page.html` holds the screens and text.
- After changing either one, run `sh build.sh` to rebuild `index.html`, then `node test.js` to check the rules.
- `simulate*.js` and `audit-options.js` play the game automatically, to check difficulty and wording.

## Credits

QR codes are drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 (MIT licence), in `vendor/`.

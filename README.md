🎷🔥

# instantromanticmood.com

Instant romantic mood. Jazz, a fire in the hearth, and outside, a distant thunderstorm…

Plain HTML, CSS and JavaScript, with no build step. The sound files are in `audio/` and credited on the page.

## Previewing

```
python3 -m http.server 8000
```

Then browse to [localhost:8000](http://localhost:8000).

## Deploying

Push to `master`, and GitHub Pages publishes it.

## Changing the sounds

- Jazz tracks play in order, from the `tracks` list in `mood.js`.
- `fire.m4a` and `rain.m4a` loop. Each has half a second of the loop repeated at both ends, so if you replace one, do the same and update its length in `loops`.

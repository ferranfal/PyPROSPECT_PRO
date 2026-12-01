# Hosting with GitHub Pages

The explorer is a static, self-contained HTML file. GitHub Pages serves it at:

https://ferranfal.github.io/PyPROSPECT_PRO/

## Repository setup

1. Keep this repository public and use `main` as its default branch.
2. Open **Settings → Pages → Build and deployment**.
3. Set **Source** to **GitHub Actions**.
4. Push to `main`, or run **Validate and publish spectral explorer** from the Actions tab.
5. Wait for both the `build` and `deploy` jobs to succeed. The deployment result contains the website URL.

The workflow rebuilds the HTML, verifies JavaScript/Python numerical agreement, and refuses to publish a stale committed HTML file. Only the standalone explorer and license are deployed. The Python library, documentation, coefficients, and illustrations remain public in the source repository. No personal access token or custom server is needed for Pages.

Pull requests run the build and numerical checks without deploying. A successful numerical check is not experimental validation of the leaf model.

## Local development

```sh
python -m pip install -r requirements.txt
python Model_Interface/build.py
python Model_Interface/verify.py
python -m http.server 8000 --directory Model_Interface --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ to preview. Stop the local server with Ctrl+C. End users can also open the downloaded `Model_Interface/index.html` directly; only JavaScript needs to be enabled.

After editing the template or scripts, rebuild and commit the regenerated HTML and provenance file together with their sources. If Pages fails, inspect the failed job in Actions. Check that the source is set to GitHub Actions and that the `github-pages` deployment environment allows `main`.

[GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

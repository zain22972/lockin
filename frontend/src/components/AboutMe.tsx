export function AboutMe() {
  return (
    <section className="about-me panel" aria-labelledby="about-me-title" data-testid="about-me">
      <div className="about-me-copy">
        <span className="about-me-kicker">A little about the maker</span>
        <h2 id="about-me-title" className="section-title">Hey, I’m Zain.</h2>
        <p>
          I’m building LOCK IN to make it easier to get started on the things we keep putting off.
          It turns a voice note or a messy task into a clear plan, then helps you follow through
          with a timer and a bit of accountability.
        </p>
        <p>
          I’m interested in making AI feel useful in everyday life — and in building tools that
          work naturally across languages.
        </p>
      </div>
      <a
        className="about-me-link"
        href="https://github.com/zain22972"
        target="_blank"
        rel="noreferrer"
        aria-label="Visit Zain on GitHub (opens in a new tab)"
      >
        <span className="about-me-github-mark" aria-hidden="true">GH</span>
        <span>
          <strong>Find me on GitHub</strong>
          <small>github.com/zain22972</small>
        </span>
        <span className="about-me-arrow" aria-hidden="true">↗</span>
      </a>
    </section>
  );
}

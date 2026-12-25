/**
 * The example beside each section of the home page. All companies, projects and startups are invented, and labelled so.
 * home-play.ts fills in the rest and makes them work.
 */
export const demos = {
  marketplace: (
    <div className="demo job" data-demo="job" data-theme="ink" role="group" aria-label="Example project">
      <p className="note">Example project. Tick the deliverables.</p>
      <div className="job-top">
        <h3>Customer onboarding app</h3>
        <div className="dial"><svg className="dial-ring" viewBox="0 0 120 120" aria-hidden="true"><circle className="track" cx="60" cy="60" r="48"/><circle className="fill" cx="60" cy="60" r="48" pathLength="100"/></svg><b id="job-count">1/4</b></div>
      </div>
      <dl><div><dt>Budget</dt><dd id="job-budget">₹1,80,000</dd></div><div><dt>Timeline</dt><dd id="job-time">4 weeks</dd></div></dl>
      <div className="chips" role="group" aria-label="How the work is paid">
        <button type="button" aria-pressed="true" data-pay="project">Project-based</button>
        <button type="button" aria-pressed="false" data-pay="hour">Hourly</button>
      </div>
      <div className="ticks-list">
        <label><input type="checkbox" id="job-1" defaultChecked /><span>Screens and user flow</span></label>
        <label><input type="checkbox" id="job-2" /><span>Working build</span></label>
        <label><input type="checkbox" id="job-3" /><span>Testing and fixes</span></label>
        <label><input type="checkbox" id="job-4" /><span>Launch and handover</span></label>
      </div>
      <p className="say" id="job-say" role="status">In progress</p>
    </div>
  ),
  network: (
    <div className="demo intro" data-demo="link">
      <div className="link-row">
        <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M82 32A37 37 0 1 0 82 68"/></svg>
        <input type="range" id="intro-range" min="0" max="100" defaultValue="0" aria-label="Introduce the founder to the decision-maker" />
        <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 32A37 37 0 1 1 18 68"/></svg>
      </div>
      <div className="link-ends"><span>Founder</span><span className="hint">Drag to introduce them</span><span>Decision-maker</span></div>
      <ol className="stages"><li>Introduction</li><li>Meeting</li><li>Commission</li></ol>
    </div>
  ),
  independent: (
    <div className="demo week" data-demo="week" role="group" aria-label="Example working week">
      <div className="week-grid"></div>
      <p className="week-say"><span id="week-say" role="status"></span> <span className="hint">Tap to plan your own week.</span></p>
    </div>
  ),
  gtm: (
    <div className="demo gtm" data-demo="gtm">
      <div className="gtm-pick">
        <div className="chips" role="group" aria-label="Industry you sell to"></div>
        <div className="chips" role="group" aria-label="Company size you sell to"></div>
      </div>
      <div className="radar" role="group" aria-label="Ten best-fit example accounts, closest fit in the middle"><i className="beam"></i></div>
      <div className="account" aria-live="polite"></div>
      <p className="note">Example data. These companies are invented.</p>
    </div>
  ),
  fundraising: (
    <div className="demo deck" data-demo="deck">
      <div className="deck-top"><p className="note">You are the investor. Swipe or use the buttons.<br />These startups are invented examples.</p>
        <div className="dial"><svg className="dial-ring" viewBox="0 0 120 120" aria-hidden="true"><circle className="track" cx="60" cy="60" r="48"/><circle className="fill" cx="60" cy="60" r="48" pathLength="100"/></svg><b id="deck-count">0</b></div></div>
      <div className="cards"></div>
      <div className="deck-actions"><button type="button" className="cta outline-cta" data-act="pass">Pass</button><button type="button" className="cta solid" data-act="connect">Connect</button></div>
      <p className="say" id="deck-say" role="status"></p>
    </div>
  ),
  vision: (
    <div className="demo union" data-demo="union">
      <svg viewBox="60 60 480 480" role="img" aria-label="Opportunities, talent, capital and relationships come together to create value">
        <g style={{ "--x": -1, "--y": -1 } as React.CSSProperties}><circle cx="224" cy="224" r="128"/><text x="202" y="199">Opportunities</text></g><g style={{ "--x": 1, "--y": -1 } as React.CSSProperties}><circle cx="376" cy="224" r="128"/><text x="398" y="199">Talent</text></g><g style={{ "--x": -1, "--y": 1 } as React.CSSProperties}><circle cx="224" cy="376" r="128"/><text x="202" y="415">Capital</text></g><g style={{ "--x": 1, "--y": 1 } as React.CSSProperties}><circle cx="376" cy="376" r="128"/><text x="398" y="415">Relationships</text></g>
        <g className="core"><rect x="258" y="258" width="84" height="84" rx="8"/><text x="300" y="307">Value</text></g>
      </svg>
    </div>
  ),
};

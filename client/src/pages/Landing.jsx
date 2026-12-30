import { createElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion as Motion, useReducedMotion } from "motion/react";
import { FiArrowRight, FiCheck, FiCheckCircle, FiClock, FiGrid, FiList, FiTarget, FiCalendar, FiLayers, FiZap, FiArrowUpRight } from "react-icons/fi";
import Brand from "../components/ui/brand.jsx";
import ThemeButton from "../components/ui/theme-button.jsx";
import Button from "../components/ui/button.jsx";
import { isLocalDemo, startDemoSession } from "../lib/demo.js";
import { motionSettings } from "../lib/motion.js";

const MotionLink = Motion.create(Link);
const features = [
  { icon: FiList, title: "Everything in its place", text: "Capture tasks, set clear priorities and keep your deadlines in one organized workspace." },
  { icon: FiTarget, title: "Progress you can see", text: "Get a clear snapshot of completed tasks, pending work and upcoming deadlines." },
  { icon: FiZap, title: "Less friction, more focus", text: "Move through your day with quick task editing, search, filters and satisfying progress updates." },
];

function WorkspacePreview() {
  const reduced = useReducedMotion();
  return (
    <Motion.div className="st-preview-wrap" initial={reduced ? false : { opacity: 0, y: 24, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .65, ease: motionSettings.ease }}>
      <div className="st-preview-glow" />
      <div className="st-preview-window" aria-label="Illustrative SmartTask dashboard with sample tasks">
        <div className="st-preview-top"><div className="st-preview-dots"><i /><i /><i /></div><span>smarttask / workspace</span><span className="st-preview-live">Preview</span></div>
        <div className="st-preview-content">
          <div className="st-preview-nav" aria-hidden="true">
            <img className="st-preview-logo" alt="" src="/smarttask-ribbon.svg" />
            <span className="st-preview-nav-active"><FiGrid size={16} /></span><span><FiList size={16} /></span><span><FiCalendar size={16} /></span>
          </div>
          <div className="st-preview-main">
            <p className="st-preview-kicker">YOUR WORKSPACE</p>
            <h2>Make today count.</h2>
            <p className="st-preview-sub">A little progress goes a long way.</p>
            <div className="st-preview-stats">
              <div><span>Total tasks</span><strong>12</strong><FiLayers /></div>
              <div><span>Completed</span><strong>8</strong><FiCheckCircle /></div>
              <div><span>Pending</span><strong>4</strong><FiClock /></div>
            </div>
            <div className="st-preview-progress">
              <div><span>Completion</span><strong>67%</strong></div>
              <div className="st-preview-track"><Motion.i initial={reduced ? false : { width: 0 }} animate={{ width: "67%" }} transition={{ duration: .9, delay: .25 }} /></div>
            </div>
            <div className="st-preview-list-title">Today's focus <span>3 tasks</span></div>
            <div className="st-preview-task"><span className="st-preview-check checked"><FiCheck /></span><span>Review project notes<small>Today</small></span><span className="st-preview-pill medium">Medium</span></div>
            <div className="st-preview-task"><span className="st-preview-check" /><span>Prepare presentation<small>Today</small></span><span className="st-preview-pill high">High</span></div>
            <div className="st-preview-task"><span className="st-preview-check" /><span>Organize workspace<small>Tomorrow</small></span><span className="st-preview-pill low">Low</span></div>
          </div>
        </div>
      </div>
      <div className="st-preview-note"><span><FiCheckCircle size={19} /></span><div><strong>One more task done</strong><small>Small wins add up.</small></div></div>
    </Motion.div>
  );
}

export default function Landing({ user, setUser }) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const signedIn = Boolean(user && localStorage.getItem("token"));
  const destination = signedIn ? "/dashboard" : "/signup";
  const enterDemo = () => { setUser(startDemoSession()); navigate("/dashboard"); };
  return (
    <div className="st-landing">
      <a href="#landing-main" className="st-skip">Skip to content</a>
      <header className="st-landing-header st-container">
        <Brand />
        <nav aria-label="Main navigation" className="st-landing-nav"><a href="#features">Features</a><a href="#how-it-works">How it works</a></nav>
        <div className="st-landing-actions">
          <ThemeButton />
          {!isLocalDemo && !signedIn && <Link className="st-landing-login" to="/login">Sign in</Link>}
          {isLocalDemo ? <Button variant="primary" onClick={enterDemo}>Open local demo <FiArrowRight /></Button> :
            <MotionLink className="st-button st-button-primary" to={destination} whileTap={reduced ? undefined : motionSettings.tap}>{signedIn ? "Workspace" : "Get started"} <FiArrowRight /></MotionLink>}
        </div>
      </header>
      <main id="landing-main">
        <section className="st-hero st-container">
          <Motion.div className="st-hero-copy" initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }}>
            <p className="st-hero-eyebrow"><span /><span>YOUR DAY, SIMPLIFIED</span></p>
            <h1>Make room for <span>what matters.</span></h1>
            <p className="st-hero-description">SmartTask is your space to organize work, prioritize what matters and turn your to-do list into meaningful progress.</p>
            <div className="st-hero-actions">
              {isLocalDemo ? <Button variant="primary" className="st-hero-cta" onClick={enterDemo}>Explore local demo <FiArrowRight size={19} /></Button> :
                <MotionLink className="st-button st-button-primary st-hero-cta" to={destination} whileHover={reduced ? undefined : motionSettings.hover} whileTap={reduced ? undefined : motionSettings.tap} transition={motionSettings.spring}>{signedIn ? "Open your workspace" : "Get started"} <FiArrowRight size={19} /></MotionLink>}
              <a href="#features" className="st-hero-secondary">Explore features <FiArrowUpRight /></a>
            </div>
            <div className="st-hero-perks"><span><FiCheckCircle /> Personal workspace</span><span><FiCheckCircle /> Light & dark mode</span></div>
          </Motion.div>
          <WorkspacePreview />
        </section>

        <section id="features" className="st-features st-container">
          <div className="st-section-heading"><p className="st-section-kicker">Built for your everyday</p><h2>Clarity from start to finish.</h2><p>Everything you need to plan, prioritize and follow through.</p></div>
          <div className="st-feature-grid">
            {features.map(({ icon: Icon, title, text }, index) => <Motion.article key={title} className="st-feature-card"
              initial={reduced ? false : { y: 14 }} whileInView={{ y: 0 }} viewport={{ once: true, amount: .25 }}
              transition={{ duration: .32, delay: index * .06 }}>
              <span className="st-feature-icon">{createElement(Icon, { size: 24, "aria-hidden": true })}</span><h3>{title}</h3><p>{text}</p>
            </Motion.article>)}
          </div>
        </section>
        <section id="how-it-works" className="st-workflow-section st-container">
          <div className="st-workflow-intro"><p className="st-section-kicker">How it works</p><h2>A simpler way to get things done.</h2><p>From the first idea to the last checkmark, keep your work in view.</p></div>
          <div className="st-workflow-steps">
            <article><span><FiList /></span><div><h3>Capture your tasks</h3><p>Add what needs attention, choose a priority and set an optional due date.</p></div></article>
            <article><span><FiCalendar /></span><div><h3>Find your next action</h3><p>Search, filter and sort your tasks to make the next step clear.</p></div></article>
            <article><span><FiCheckCircle /></span><div><h3>Finish with confidence</h3><p>Mark tasks complete and watch your progress update.</p></div></article>
          </div>
        </section>
        <section className="st-final-cta st-container">
          <div><h2>Ready to make today count?</h2><p>Start with one task. Build momentum from there.</p></div>
          {isLocalDemo ? <Button variant="primary" onClick={enterDemo}>Open local demo <FiArrowRight /></Button> : <MotionLink className="st-button st-button-primary" to={destination} whileTap={reduced ? undefined : motionSettings.tap}>{signedIn ? "Open workspace" : "Get started"} <FiArrowRight /></MotionLink>}
        </section>
      </main>
      <footer className="st-landing-footer st-container"><Brand /><span>Built by Strange Codes.</span><a href="#landing-main">Back to top ↑</a></footer>
    </div>
  );
}

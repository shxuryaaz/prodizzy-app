import { NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import { join } from 'path'

const LANDING_RUNTIME = `<script>
(function () {
  function leavesWithText(value) {
    return Array.from(document.querySelectorAll('h1,h2,h3,p,a,span,button'))
      .filter(function (element) {
        return element.children.length === 0 && element.textContent.trim() === value;
      });
  }

  function replaceText(from, to) {
    leavesWithText(from).forEach(function (element) {
      element.textContent = to;
    });
  }

  function setLink(text, nextText, href) {
    Array.from(document.querySelectorAll('a')).forEach(function (anchor) {
      if (anchor.textContent.trim() === text) {
        if (anchor.textContent.trim() !== nextText) anchor.textContent = nextText;
        if (anchor.getAttribute('href') !== href) anchor.href = href;
      }
    });
  }

  function hideComponentByText(text) {
    leavesWithText(text).forEach(function (element) {
      var container = element.closest('div[class$="-container"]');
      if (container) container.classList.add('cro-hidden');
    });
  }

  function hideComponentInSection(selector, text) {
    var root = document.querySelector(selector);
    if (!root) return;
    Array.from(root.querySelectorAll('h1,h2,h3,p,a,span,button'))
      .filter(function (element) {
        return element.children.length === 0 && element.textContent.trim() === text;
      })
      .forEach(function (element) {
        var container = element.closest('div[class$="-container"]');
        if (container) container.classList.add('cro-hidden');
      });
  }

  function applyLandingContent() {
    var product = document.querySelector('section.framer-9t0jdu');
    var ranking = document.querySelector('section.framer-nigxox');
    var setup = document.querySelector('section.framer-53ogpy');
    if (product) product.id = 'product';
    if (ranking) ranking.id = 'ranking';
    if (setup) setup.id = 'how-it-works';

    replaceText('AI Chief of Staff for your Company', 'One link for founder inbound. One queue for what matters.');
    replaceText(
      'Prodizzy helps companies prioritize relationships, opportunities, and inbound so you always know who deserves attention next.',
      'Collect investor, candidate, customer, and partner requests in one place. Prodizzy ranks each submission against your current priorities and shows why it belongs where it does.'
    );
    replaceText('Trusted by 10,000+ founders & business owners.', 'Private by default. Explainable ranking. No autonomous sending.');
    replaceText('Trusted by founders across YC, Techstars, and a16z portfolio companies.', 'Private by default. Explainable ranking. No autonomous sending.');
    replaceText('Get Early Access', 'Create your founder inbox');
    replaceText('Get 14 days free trial', 'Create your founder inbox');
    replaceText('Smart AI solutions for modern teams', 'Important requests arrive without enough context');
    replaceText(
      'Unlock smooth, automated workflows with smart tools that reduce manual work, speed up decisions team efficiency.',
      'Investor introductions live in email. Candidates arrive through DMs. Partnership and customer requests show up everywhere. Prodizzy gives people one structured way to reach you.'
    );
    replaceText('Let AI handle repetitive tasks like dispatching and forms.', 'Share one link for investors, candidates, customers, partners, and other opportunities.');
    replaceText('Intelligent AI agents work', 'See why each request belongs where it does');
    replaceText(
      'Our AI agents handle tasks, learn from behavior, and adapt in real-time giving you more time to focus on what matters.',
      'Prodizzy uses your active priorities, request category, specific matching signals, and context quality to order the queue. You can inspect the evidence and change the result.'
    );
    replaceText('Useful contextbot', 'Context quality');
    replaceText('Instant How it works', 'From shared link to a clear decision');
    replaceText('Auto-assign cards, move tasks keep boards updated through agents.', 'Choose what matters, publish your company page, and share one link.');
    replaceText('Help & Support', 'Private beta');
    replaceText(
      'Helping you understand how Finance AI delivers security, compliance, and smarter financial automation.',
      'Clear answers about privacy, ranking, and founder control.'
    );
    replaceText('Let AI take the busywork off your team’s plate', 'Give inbound one door and every decision one place');
    replaceText(
      'From dispatching and documents to messages and reports automate the tasks your team shouldn’t be doing manually.',
      'Share one link, collect the context you need, and review what deserves attention next.'
    );
    replaceText('AI agents that automate work, scale operations and give your team time back.', 'Founder inbound, ranked by current priorities.');
    replaceText('Get tips, product updates, and insights on working smarter with AI.', 'Get early access and occasional product updates.');

    hideComponentByText('HubSpot');
    hideComponentByText('MailChimp');
    hideComponentByText('Zoom');
    hideComponentByText('What does Prodizzy prioritize?');
    hideComponentByText('How secure is my data?');
    hideComponentByText('Can I test agents before going live?');
    hideComponentByText('What tools can I integrate with?');
    hideComponentByText('What if I need a custom AI workflow?');
    leavesWithText('Pages').forEach(function (element) {
      var anchor = element.closest('a');
      if (anchor) anchor.classList.add('cro-hidden');
    });
    hideComponentInSection('section.framer-9t0jdu', 'Private review');
    hideComponentInSection('section.framer-9t0jdu', 'Explainable ranking');
    hideComponentInSection('section.framer-9t0jdu', 'Reply drafting');

    document.querySelectorAll('section.framer-53ogpy a').forEach(function (anchor) {
      anchor.classList.add('cro-hidden');
    });

    setLink('About', 'Product', '#product');
    setLink('Blog', 'How it works', '#how-it-works');
    setLink('Pricing', 'How ranking works', '#ranking');
    setLink('Book a demo', 'Sign in', '/login');
    setLink('Create your founder inbox', 'Create your founder inbox', '/onboarding');

    document.querySelectorAll('footer a').forEach(function (anchor) {
      var text = anchor.textContent.trim();
      if (text === 'Privacy Policy') {
        anchor.textContent = 'Privacy';
        anchor.href = '/privacy';
      } else if (text === 'Contact') {
        anchor.textContent = 'Sign in';
        anchor.href = '/login';
      } else if (!['Home', 'Privacy', 'Sign in'].includes(anchor.textContent.trim())) {
        anchor.classList.add('cro-hidden');
      }
    });

    var footer = document.querySelector('footer');
    if (footer) {
      var betaHeading = Array.from(footer.querySelectorAll('h3')).find(function (heading) {
        return heading.textContent.trim() === 'Private beta';
      });
      var betaBlock = betaHeading && betaHeading.parentElement && betaHeading.parentElement.parentElement;
      if (betaBlock) betaBlock.classList.add('cro-hidden');
    }

    document.querySelectorAll('a[href*="framer.com"]').forEach(function (anchor) {
      anchor.classList.add('cro-hidden');
    });

    document.querySelectorAll('a').forEach(function (anchor) {
      if (!anchor.textContent.trim() && anchor.querySelector('img')) {
        anchor.setAttribute('aria-label', 'Prodizzy home');
      }
    });

    var diagramAlts = {
      'diagram-priority-match.svg': 'A request matching the active fundraising priority',
      'diagram-specific-signals.svg': 'Submission phrases connected to specific priority criteria',
      'diagram-context-quality.svg': 'Request context quality with completed evidence fields',
      'diagram-founder-override.svg': 'Original rule estimate preserved beside a founder override',
      'diagram-optional-assistance.svg': 'Optional assistance shown off by default with founder control',
      'icon-publish-page.svg': 'Publish your page',
      'icon-collect-context.svg': 'Collect useful context',
      'icon-decide-evidence.svg': 'Decide with evidence'
    };
    document.querySelectorAll('img').forEach(function (image) {
      Object.keys(diagramAlts).forEach(function (file) {
        if ((image.currentSrc || image.src).includes(file)) image.alt = diagramAlts[file];
      });
    });
  }

  var _push = history.pushState.bind(history);
  history.pushState = function (state, title, url) {
    if (typeof url === 'string' && /\\/contact/.test(url)) {
      window.location.href = '/onboarding';
      return;
    }
    return _push(state, title, url);
  };
  // Also catch plain anchor clicks before Framer handles them
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (a) {
      var href = a.getAttribute('href') || '';
      if (href === './contact' || href === '/contact') {
        e.preventDefault();
        e.stopPropagation();
        window.location.href = '/onboarding';
      }
    }
  }, true);

  applyLandingContent();
  var pending = false;
  var observer = new MutationObserver(function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      applyLandingContent();
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.setTimeout(function () {
    applyLandingContent();
    observer.disconnect();
  }, 5000);
})();
</script>`

const PRODUCT_SCREENSHOT_STYLE = `<style>
.framer-1wq4f89,
.framer-obybym,
.framer-1x2cf5i,
.framer-hei9bb,
.framer-11o9fgy-container,
.framer-19fx3fz,
.framer-1rbzljj,
.cro-hidden {
  display: none !important;
}
img[src*="/product-dashboard.png"] {
  object-fit: contain !important;
  object-position: center top !important;
  background: rgb(245, 245, 245);
  filter: contrast(1.08);
}
@media (max-width: 809.98px) {
  .framer-9t0jdu,
  .framer-1hhj8cs-container,
  .framer-gwm4f1-container,
  a[href="#product"] {
    display: none !important;
  }
}
</style>`

export async function GET() {
  let html = readFileSync(join(process.cwd(), 'public/framer.html'), 'utf-8')
  html = html.replace('</head>', PRODUCT_SCREENSHOT_STYLE + '\n</head>')
  html = html.replace('</body>', LANDING_RUNTIME + '\n</body>')
  return new NextResponse(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  })
}

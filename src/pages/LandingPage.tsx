import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Lock, Share2, Sparkles } from 'lucide-react';
import { BuyMeABurgerModal } from '../components/BuyMeABurgerModal';
import { InteractiveInvitationStage } from '../components/InteractiveInvitationStage';
import { EDITORIAL_IMAGES, INVITATION_TEMPLATES } from '../data/presets';
import { ThemeId } from '../types/invitation';

interface DemoPrompt {
  id: string;
  label: string;
  question: string;
  yesText: string;
  noText: string;
  emoji: string;
  celebrationHeadline: string;
  secretMessage: string;
  themeId: ThemeId;
  bgColorFrom: string;
  bgColorTo: string;
  accentColor: string;
}

const DEMO_PROMPTS: DemoPrompt[] = [
  {
    id: 'love',
    label: 'Do you love me?',
    question: 'Do you love me?',
    yesText: 'YES ❤️',
    noText: 'NO 💀',
    emoji: '❤️',
    celebrationHeadline: 'OMG! I knew you would say YES! ❤️',
    secretMessage:
      "Congratulations! You've officially accepted my date invitation.\n\n📅 Date: Saturday\n⏰ Time: 6:00 PM\n📍 Location: A secret place\n\nDress nicely. I'll see you there! 🌹",
    themeId: 'rose-velvet',
    bgColorFrom: '#FFF1F4',
    bgColorTo: '#FFE0E8',
    accentColor: '#E11D48',
  },
  {
    id: 'crush',
    label: 'Secret crush',
    question: 'Are you secretly crushing on me?',
    yesText: 'Fine, YES 👀',
    noText: 'No way',
    emoji: '👀',
    celebrationHeadline: 'Caught blushing in real time! 👀',
    secretMessage:
      'Plot twist: I was hoping you would say yes. Text me right now so we can grab coffee this week! ☕💌',
    themeId: 'lavender-haze',
    bgColorFrom: '#F5F3FF',
    bgColorTo: '#E9D5FF',
    accentColor: '#7C3AED',
  },
  {
    id: 'prank',
    label: 'Funny dare',
    question: 'Are you paying for boba today?',
    yesText: 'YES, my treat 🧋',
    noText: 'Never 😂',
    emoji: '😂',
    celebrationHeadline: 'Screenshot locked — no take-backs! 😂',
    secretMessage:
      "It's officially binding now. Large brown sugar milk tea, 50% sweet, less ice. Thank you in advance! 🧋✨",
    themeId: 'sunlit-peach',
    bgColorFrom: '#FFF7ED',
    bgColorTo: '#FED7AA',
    accentColor: '#EA580C',
  },
  {
    id: 'bestie',
    label: 'Best friends',
    question: 'Will you be my best friend forever?',
    yesText: 'Forever 🫂',
    noText: 'Nope',
    emoji: '🫂',
    celebrationHeadline: 'Bestie contract renewed for life! 🫂',
    secretMessage:
      'Zero exits allowed. Prepare for endless snacks, terrible jokes, and spontaneous weekend trips! 🍓☀️',
    themeId: 'meadow-mint',
    bgColorFrom: '#ECFDF5',
    bgColorTo: '#D1FAE5',
    accentColor: '#059669',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const [activeDemoId, setActiveDemoId] = useState<string>(DEMO_PROMPTS[0].id);
  const [supportOpen, setSupportOpen] = useState(false);

  const activeDemo =
    DEMO_PROMPTS.find((d) => d.id === activeDemoId) ?? DEMO_PROMPTS[0];

  return (
    <div className="bg-[#FDFBF9] text-[#1B1418]">
      {/* Hero Section: Editorial split with live interactive escaping NO playground */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-semibold text-rose-700 mb-3">
              Interactive invitations with a mischievous twist
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-[#1B1418] [text-wrap:balance]">
              Ask the question. Make{' '}
              <span className="italic text-rose-600">NO</span> impossible to catch.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#65565E] leading-relaxed max-w-xl">
              Craft a personalized Yes/No link in under a minute. When they try to tap
              NO, it dodges across the screen with funnier excuses until they say YES
              and unlock your hidden surprise.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/create"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-rose-600 text-white text-base font-semibold hover:bg-rose-700 transition-colors shadow-[0_14px_28px_-10px_rgba(225,29,72,0.45)] whitespace-nowrap"
              >
                Create Your Invitation
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#templates"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-[#E6D7D1] bg-white text-sm font-semibold text-[#1B1418] hover:border-rose-300 hover:text-rose-700 transition-colors whitespace-nowrap"
              >
                Explore Templates
              </a>
            </div>

            <div className="mt-9 pt-7 border-t border-[#EFE6E2] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-[#65565E]">
              <span>No login required for receivers</span>
              <span aria-hidden="true" className="text-[#D4C3BC]">
                ·
              </span>
              <span>Secret locked until YES</span>
              <span aria-hidden="true" className="text-[#D4C3BC]">
                ·
              </span>
              <span>Live visit & escape stats</span>
            </div>
          </div>

          {/* Right Column: Live Interactive Escaping NO Sandbox */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="text-xs font-semibold text-[#65565E]">
                Interactive preview — try clicking NO
              </span>
              <span className="text-xs text-[#8D7B84]">
                Works on desktop & touch
              </span>
            </div>

            <InteractiveInvitationStage
              key={activeDemo.id}
              mode="embedded"
              question={activeDemo.question}
              yesText={activeDemo.yesText}
              noText={activeDemo.noText}
              celebrationHeadline={activeDemo.celebrationHeadline}
              secretMessage={activeDemo.secretMessage}
              themeId={activeDemo.themeId}
              bgColorFrom={activeDemo.bgColorFrom}
              bgColorTo={activeDemo.bgColorTo}
              accentColor={activeDemo.accentColor}
              emoji={activeDemo.emoji}
              allowReplay={true}
              secondaryActionLabel="Customize This"
              onSecondaryAction={() => navigate('/create')}
            />

            {/* Segmented Demo Question Switcher */}
            <div
              role="tablist"
              aria-label="Sample questions"
              className="mt-3 flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F5EEEB] rounded-xl"
            >
              {DEMO_PROMPTS.map((item) => {
                const isActive = item.id === activeDemo.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveDemoId(item.id)}
                    className={`flex-1 min-w-fit px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-[#1B1418] shadow-xs'
                        : 'text-[#65565E] hover:text-[#1B1418]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works: Editorial numbered narrative + bespoke stationery photography */}
      <section
        id="how-it-works"
        className="border-t border-[#EFE6E2] bg-white py-20 lg:py-24"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <p className="text-sm font-semibold text-rose-700 mb-3">
                  How it works
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1B1418] [text-wrap:balance]">
                  Part romantic note, part uncatchable prank.
                </h2>
                <p className="mt-4 text-sm sm:text-base text-[#65565E] leading-relaxed">
                  Designed to feel personal, instant, and unforgettable on any phone or
                  laptop. Your receiver gets one clean screen focused entirely on your
                  question.
                </p>
              </div>

              <div className="mt-8 overflow-hidden rounded-2xl border border-[#EFE6E2] bg-[#FAF4F0] aspect-[4/3]">
                <img
                  src={EDITORIAL_IMAGES.envelope}
                  alt="Blush cotton envelope sealed with a crimson wax heart next to a garden rose"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center divide-y divide-[#EFE6E2]">
              <div className="pb-8 flex gap-5">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1B1418]">
                    01. Personalize your question & hidden reveal
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-[#65565E] leading-relaxed">
                    Start from a template or write your own prompt, button labels, gradient
                    colors, and photo. Tuck your date details or love note inside the
                    secret vault.
                  </p>
                </div>
              </div>

              <div className="py-8 flex gap-5">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1B1418]">
                    02. Share one private link anywhere
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-[#65565E] leading-relaxed">
                    Drop your unique link in WhatsApp, Instagram DMs, or Telegram. No app
                    download or receiver login needed — they land right on your question.
                  </p>
                </div>
              </div>

              <div className="py-8 flex gap-5">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1B1418]">
                    03. Secret message stays sealed until YES
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-[#65565E] leading-relaxed">
                    Your hidden message is stored separately from the public question card
                    and only unlocked after YES is clicked, bursting open with hearts and
                    confetti.
                  </p>
                </div>
              </div>

              <div className="pt-8 flex gap-5">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1B1418]">
                    04. See every visit & escape attempt privately
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-[#65565E] leading-relaxed">
                    Check your private Creator Dashboard to see when they opened your link,
                    how many times they tried to chase the NO button, and the exact minute
                    they finally said YES.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ready-Made Templates Showcase */}
      <section id="templates" className="border-t border-[#EFE6E2] py-20 lg:py-24">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-sm font-semibold text-rose-700 mb-2">
                Ready-made templates
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1B1418] [text-wrap:balance]">
                Pick a starting point and make it yours.
              </h2>
            </div>
            <Link
              to="/create"
              className="text-sm font-semibold text-rose-700 hover:text-rose-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Start from blank
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {INVITATION_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => navigate(`/create?template=${template.id}`)}
                className="group text-left bg-white border border-[#EFE6E2] rounded-2xl overflow-hidden hover:border-rose-300 transition-all flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-rose-500"
              >
                {template.previewImage ? (
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#FAF4F0]">
                    <img
                      src={template.previewImage}
                      alt={template.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ${
                        template.id === 'retro-pixel-kawaii' ? 'pixelated' : ''
                      }`}
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${template.draft.bgColorFrom}, ${template.draft.bgColorTo})`,
                    }}
                    className="aspect-[16/10] w-full flex flex-col items-center justify-center p-6 text-center"
                  >
                    <span className="text-4xl mb-2">{template.emoji}</span>
                    <span className="font-display text-lg font-semibold text-[#1B1418] line-clamp-2 max-w-[240px]">
                      {template.draft.question}
                    </span>
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#7D6C75] mb-1.5">
                      <span>{template.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{template.subtitle}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#1B1418] group-hover:text-rose-700 transition-colors">
                      {template.draft.question}
                    </h3>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#F4ECE8] flex items-center justify-between text-xs font-semibold text-rose-700">
                    <span>Use template</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Final Conversion Band */}
      <section className="border-t border-[#EFE6E2] bg-white py-20">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1B1418] [text-wrap:balance]">
            Ready to send a question they can’t refuse?
          </h2>
          <p className="mt-4 text-base text-[#65565E] max-w-xl mx-auto">
            Customize your colors, buttons, and secret reveal in seconds. Generate a
            private share link and watch what happens.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/create"
              className="inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl bg-rose-600 text-white text-base font-semibold hover:bg-rose-700 transition-colors shadow-[0_14px_28px_-10px_rgba(225,29,72,0.45)] whitespace-nowrap"
            >
              Create Your Link Now
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-4 rounded-2xl border border-[#E6D7D1] bg-[#FDFBF9] text-sm font-semibold text-[#1B1418] hover:border-rose-300 hover:text-rose-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Buy Me a Burger · 7-Day Pass 🍔</span>
            </button>
          </div>
          <p className="mt-3 text-xs text-[#8D7B84]">
            Customize & preview free · Pay what you want (minimum ₹10) and unlock 7 days of membership · No auto-pay
          </p>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#EFE6E2] py-10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col gap-6 text-sm text-[#7D6C75]">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="font-display font-bold text-[#1B1418]">
              Just Say Yes!
            </span>
            <div className="flex flex-wrap items-center justify-center gap-6">
              <Link to="/create" className="hover:text-[#1B1418] transition-colors">
                Create
              </Link>
              <Link to="/dashboard" className="hover:text-[#1B1418] transition-colors">
                Dashboard
              </Link>
              <a href="#templates" className="hover:text-[#1B1418] transition-colors">
                Templates
              </a>
              <button
                type="button"
                onClick={() => setSupportOpen(true)}
                className="hover:text-[#1B1418] transition-colors cursor-pointer"
              >
                7-Day Membership 🍔
              </button>
            </div>
            <span className="text-xs">
              Built for romantic surprises & harmless pranks.
            </span>
          </div>

          <div className="pt-4 border-t border-[#F4ECE8] flex items-center justify-between text-[11px] text-[#9A8A92]">
            <span>© {new Date().getFullYear()} Just Say Yes!</span>
            <Link
              to="/admin/login"
              className="hover:text-[#65565E] transition-colors"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </footer>

      <BuyMeABurgerModal open={supportOpen} onClose={() => setSupportOpen(false)} />
    </div>
  );
}

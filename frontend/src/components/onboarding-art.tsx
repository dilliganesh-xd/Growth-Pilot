import {
  Bank, Briefcase, Buildings, Calendar, CalendarBlank, CalendarCheck, CalendarDots, CalendarHeart, CalendarX, Camera, CellSignalFull,
  CellSignalHigh, CellSignalLow, CellSignalMedium, ChatCircleDots, ChatsCircle, ChatTeardropText, CheckCircle, Checks, CircleDashed,
  ClockCountdown, Coffee, Confetti, Crown, Diamond, Dress, FacebookLogo, Fire, Flag, Flask, Flower, Footprints, Gift, GoogleLogo,
  GraduationCap, Handshake, Heart, Hourglass, HourglassHigh, HourglassLow, HourglassMedium, HourglassSimpleHigh, House, Image,
  InstagramLogo, Lightbulb, Lightning, MagicWand, MagnifyingGlass, MapPin, MapPinLine, MapTrifold, Megaphone, NavigationArrow,
  Needle, Package, PaperPlaneTilt, PencilSimple, Phone, Prohibit, Question, Repeat, Scissors, ShoppingCart, Sparkle, Star, Storefront,
  Tag, Target, Timer, Tray, TrendUp, TShirt, UserFocus, UserMinus, Users, WhatsappLogo, XCircle,
} from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { EASE } from './layout'
import type { AppIcon } from './ui/primitives'

type Meta = { icon: AppIcon; color: string }
const m = (icon: AppIcon, color: string): Meta => ({ icon, color })

const C = {
  blue: 'var(--a-online)', pink: 'var(--a-social)', green: 'var(--a-followup)', amber: 'var(--a-offers)',
  orange: 'var(--a-repeat)', violet: 'var(--a-ai)', ink: 'var(--primary)', muted: 'var(--fg-subtle)',
  whatsapp: '#25D366', instagram: '#E1306C', google: '#4285F4', facebook: '#1877F2',
}

/**
 * An icon and colour for every interview answer (filled Phosphor glyphs, Apple style).
 * Things (products, channels…) get distinct colours; scales (how often, how many) keep one colour
 * per question and let the icon itself progress.
 */
export const OPTION_META: Record<string, Record<string, Meta>> = {
  stage: { planning: m(Lightbulb, C.violet), new: m(Sparkle, C.blue), growing: m(TrendUp, C.green), established: m(Crown, C.amber) },
  skill: { calls: m(Phone, C.blue), posts: m(Image, C.pink), edits: m(MagicWand, C.violet), apps: m(Lightning, C.amber) },
  goal: { orders: m(ShoppingCart, C.green), reach: m(Megaphone, C.pink), repeat: m(Repeat, C.orange), walkins: m(Storefront, C.blue) },
  interests: {
    instagram: m(InstagramLogo, C.instagram), whatsapp: m(WhatsappLogo, C.whatsapp), ai_tools: m(Sparkle, C.violet), photos: m(Camera, C.pink),
    offers: m(Tag, C.amber), repeat: m(Heart, C.orange), google: m(GoogleLogo, C.google),
  },
  language: { en: m(ChatTeardropText, C.blue), ta: m(ChatTeardropText, C.green), hi: m(ChatTeardropText, C.orange) },
  segment: { boutique: m(TShirt, C.pink), cafe: m(Coffee, C.amber), salon: m(Scissors, C.violet), home_insta: m(Camera, C.blue), retail: m(Storefront, C.green) },
  products: { sarees: m(Dress, C.pink), kurtis: m(TShirt, C.violet), blouses: m(Flower, C.orange), stitching: m(Needle, C.blue), bridal: m(Diamond, C.amber), other: m(PencilSimple, C.muted) },
  customers: { working_women: m(Briefcase, C.blue), students: m(GraduationCap, C.violet), brides: m(Heart, C.pink), homemakers: m(House, C.green), other: m(PencilSimple, C.muted) },
  channels: {
    walkins: m(Footprints, C.orange), instagram: m(InstagramLogo, C.instagram), whatsapp: m(WhatsappLogo, C.whatsapp), google: m(GoogleLogo, C.google),
    facebook: m(FacebookLogo, C.facebook), referrals: m(Handshake, C.amber), marketplace: m(ShoppingCart, C.violet),
  },
  enquiries: { lt5: m(CellSignalLow, C.blue), '5_15': m(CellSignalMedium, C.blue), '15_30': m(CellSignalHigh, C.blue), '30plus': m(CellSignalFull, C.blue) },
  posting: { daily: m(Fire, C.pink), '2_3_week': m(CalendarDots, C.pink), weekly: m(CalendarCheck, C.pink), '8_10_days': m(CalendarBlank, C.pink), rarely: m(CalendarX, C.pink) },
  google_profile: { yes_reviews: m(Star, C.blue), yes: m(MapPin, C.blue), no: m(MapPinLine, C.blue), not_sure: m(Question, C.blue) },
  followup: { always: m(CheckCircle, C.green), sometimes: m(ClockCountdown, C.green), rarely: m(Hourglass, C.green), never: m(XCircle, C.green) },
  offers: { monthly: m(CalendarHeart, C.amber), festivals: m(Confetti, C.amber), rarely: m(Hourglass, C.amber), never: m(Prohibit, C.amber) },
  repeat: { most: m(Crown, C.orange), half: m(Users, C.orange), few: m(UserMinus, C.orange), not_sure: m(Question, C.orange) },
  ai: { not_yet: m(CircleDashed, C.violet), tried: m(Flask, C.violet), weekly: m(Sparkle, C.violet), daily: m(Lightning, C.violet) },
  challenge: {
    not_enough_customers: m(UserFocus, C.blue), enquire_no_buy: m(ShoppingCart, C.orange), dont_post: m(CalendarX, C.pink),
    dont_know_content: m(Lightbulb, C.amber), too_much_replying: m(ChatsCircle, C.green), slow_inventory: m(Package, C.violet),
    ads: m(Megaphone, C.pink), more_repeat: m(Repeat, C.orange),
  },
  daily_time: { '5': m(HourglassLow, C.violet), '10': m(HourglassMedium, C.violet), '15': m(HourglassHigh, C.violet), '20': m(HourglassSimpleHigh, C.violet) },
  city: {
    chennai: m(Bank, C.blue), coimbatore: m(MapPin, C.green), madurai: m(Bank, C.orange), trichy: m(MapPin, C.violet),
    salem: m(MapPin, C.pink), bengaluru: m(Buildings, C.amber), other: m(PencilSimple, C.muted),
  },
}

type Art = { main: AppIcon; chips: [Meta, Meta, Meta] }

/** One small scene per question: a main icon with three related chips floating around it. */
const ART: Record<string, Art> = {
  segment: { main: Storefront, chips: [m(TShirt, C.pink), m(Coffee, C.amber), m(Scissors, C.violet)] },
  products: { main: TShirt, chips: [m(Dress, C.pink), m(Diamond, C.amber), m(Needle, C.blue)] },
  customers: { main: Users, chips: [m(Briefcase, C.blue), m(GraduationCap, C.violet), m(Heart, C.pink)] },
  channels: { main: MagnifyingGlass, chips: [m(InstagramLogo, C.instagram), m(WhatsappLogo, C.whatsapp), m(GoogleLogo, C.google)] },
  enquiries: { main: Tray, chips: [m(ChatCircleDots, C.green), m(Phone, C.blue), m(CellSignalFull, C.violet)] },
  posting: { main: CalendarDots, chips: [m(Image, C.pink), m(Heart, C.orange), m(PaperPlaneTilt, C.blue)] },
  google_profile: { main: MapPin, chips: [m(Star, C.amber), m(GoogleLogo, C.google), m(Storefront, C.green)] },
  followup: { main: ChatTeardropText, chips: [m(ClockCountdown, C.amber), m(Checks, C.green), m(WhatsappLogo, C.whatsapp)] },
  offers: { main: Tag, chips: [m(Gift, C.pink), m(Confetti, C.amber), m(Calendar, C.violet)] },
  repeat: { main: Repeat, chips: [m(Heart, C.pink), m(Users, C.blue), m(Star, C.amber)] },
  ai: { main: Sparkle, chips: [m(MagicWand, C.violet), m(ChatTeardropText, C.blue), m(Lightning, C.amber)] },
  challenge: { main: Target, chips: [m(TrendUp, C.green), m(Lightbulb, C.amber), m(Flag, C.pink)] },
  daily_time: { main: Timer, chips: [m(Coffee, C.amber), m(CalendarCheck, C.green), m(Lightning, C.violet)] },
  city: { main: MapTrifold, chips: [m(Storefront, C.green), m(NavigationArrow, C.blue), m(Buildings, C.violet)] },
}
const FALLBACK: Art = { main: Sparkle, chips: [m(TrendUp, C.green), m(Star, C.amber), m(Heart, C.pink)] }

// Chip positions around the centre tile (percent of the card), each with its own float delay.
const SPOTS = [
  { left: '17%', top: '30%', delay: 0 },
  { left: '80%', top: '26%', delay: 0.9 },
  { left: '70%', top: '74%', delay: 1.6 },
]

/** iOS-style squircle: colour gradient, white filled glyph, soft highlight. */
export function Squircle({ icon: Icon, color, size = 'sm', className }: { icon: AppIcon; color: string; size?: 'sm' | 'lg'; className?: string }) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center text-white', size === 'lg' ? 'h-14 w-14 rounded-[16px]' : 'h-11 w-11 rounded-[12px]', className)}
      style={{
        background: `linear-gradient(180deg, color-mix(in oklab, ${color} 70%, white) 0%, ${color} 100%)`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.4), 0 10px 22px -10px ${color}`,
      }}
    >
      <Icon weight="fill" className={size === 'lg' ? 'h-7 w-7' : 'h-[22px] w-[22px]'} />
    </span>
  )
}

/** Animated spot illustration shown above each interview question. Decorative only. */
export function QuestionArt({ qkey, className }: { qkey: string; className?: string }) {
  const art = ART[qkey] ?? FALLBACK
  return (
    <div
      className={cn(
        'relative h-[132px] overflow-hidden rounded-[28px] border border-line bg-[linear-gradient(130deg,color-mix(in_oklab,var(--aurora-1)_38%,var(--surface))_0%,color-mix(in_oklab,var(--aurora-2)_42%,var(--surface))_55%,color-mix(in_oklab,var(--aurora-3)_55%,var(--surface))_100%)] sm:h-[150px]',
        className,
      )}
      aria-hidden
    >
      <div className="growth-chevrons absolute inset-0 opacity-50" />
      <div className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/50 blur-2xl dark:bg-white/10" />
      <motion.div
        initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.05 }}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        <div className="badge-glass grid h-[72px] w-[72px] place-items-center rounded-[22px] shadow-pop">
          <Squircle icon={art.main} color="var(--logo-b)" size="lg" />
        </div>
      </motion.div>
      {art.chips.map(({ icon, color }, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.18 + i * 0.09 }}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: SPOTS[i].left, top: SPOTS[i].top }}
        >
          <div className="animate-float" style={{ animationDelay: `${SPOTS[i].delay}s` }}>
            <Squircle icon={icon} color={color} />
          </div>
        </motion.div>
      ))}
      <motion.span
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6, ease: EASE }}
        className="absolute left-[30%] top-[72%] text-[var(--logo-c)]"
      >
        <Sparkle weight="fill" className="h-3.5 w-3.5 animate-pulse" />
      </motion.span>
      <motion.span
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.6, ease: EASE }}
        className="absolute left-[62%] top-[16%] text-[var(--logo-a)]"
      >
        <Sparkle weight="fill" className="h-3 w-3 animate-pulse [animation-delay:0.7s]" />
      </motion.span>
    </div>
  )
}

export const BASE_MOTION_TYPES = [
  "zoom_in",
  "zoom_out",
  "pan_left",
  "pan_right",
  "impact_shake",
  "tilt_up",
  "tilt_down",
  "dutch_tilt",
  "ken_burns_diag",
  "pulse_beat",
] as const;

export type BaseMotionType = (typeof BASE_MOTION_TYPES)[number];

export const MOTION_PRESET_CATEGORIES = [
  "Establishing & Worldbuilding",
  "Character Entrance & Aura",
  "Action & Combat",
  "Power-Up & Transformation",
  "Dialogue & Tension",
  "Plot Twist & Cliffhanger",
  "Emotion & Slice of Life",
  "Mystery & Horror",
  "Recap Pacing & Transitions",
  "Webtoon & Vertical Scroll",
] as const;

export type MotionPresetCategory = (typeof MOTION_PRESET_CATEGORIES)[number];

export interface MotionPresetDefinition {
  id: string;
  label: string;
  category: MotionPresetCategory;
  description: string;
  baseAnimation: BaseMotionType;
  intensity: number;
  reverse?: boolean;
}

export const MOTION_PRESETS = [
  // 1. Establishing & Worldbuilding (10)
  {
    id: "city_skyline_pan",
    label: "City Skyline Pan",
    category: "Establishing & Worldbuilding",
    description: "Sweeps across sprawling cityscapes and opening skyline establishing panels.",
    baseAnimation: "pan_right",
    intensity: 0.95,
  },
  {
    id: "dungeon_gate_reveal",
    label: "Dungeon Gate Reveal",
    category: "Establishing & Worldbuilding",
    description: "Tilts upward from the entrance threshold to emphasize towering dungeon scale.",
    baseAnimation: "tilt_up",
    intensity: 1.05,
  },
  {
    id: "academy_courtyard_drift",
    label: "Academy Courtyard Drift",
    category: "Establishing & Worldbuilding",
    description: "Diagonal establishing drift ideal for school, guild, or sect grounds.",
    baseAnimation: "ken_burns_diag",
    intensity: 0.85,
  },
  {
    id: "rooftop_horizon_sweep",
    label: "Rooftop Horizon Sweep",
    category: "Establishing & Worldbuilding",
    description: "Horizontal sweep left across high-altitude rooftops and distant horizons.",
    baseAnimation: "pan_left",
    intensity: 1.0,
  },
  {
    id: "castle_approach_push",
    label: "Castle Approach Push",
    category: "Establishing & Worldbuilding",
    description: "Steady push-in toward a fortress, citadel, or looming headquarters.",
    baseAnimation: "zoom_in",
    intensity: 0.9,
  },
  {
    id: "wasteland_wide_pull",
    label: "Wasteland Wide Pull",
    category: "Establishing & Worldbuilding",
    description: "Pulls back to reveal desolate ruins, battlefields, or aftermath craters.",
    baseAnimation: "zoom_out",
    intensity: 1.0,
  },
  {
    id: "alleyway_creep_in",
    label: "Alleyway Creep In",
    category: "Establishing & Worldbuilding",
    description: "Slow, cautious push into narrow urban backstreets and shadows.",
    baseAnimation: "zoom_in",
    intensity: 0.8,
  },
  {
    id: "throne_room_ascend",
    label: "Throne Room Ascend",
    category: "Establishing & Worldbuilding",
    description: "Upward camera climb highlighting royal steps, pillars, and authority.",
    baseAnimation: "tilt_up",
    intensity: 1.1,
  },
  {
    id: "rainy_street_drift",
    label: "Rainy Street Drift",
    category: "Establishing & Worldbuilding",
    description: "Moody reverse diagonal glide suited for rain-soaked night transitions.",
    baseAnimation: "ken_burns_diag",
    intensity: 0.8,
    reverse: true,
  },
  {
    id: "shrine_stairs_tilt",
    label: "Shrine Stairs Tilt",
    category: "Establishing & Worldbuilding",
    description: "Gentle downward tilt over temple steps, gates, or quiet landmarks.",
    baseAnimation: "tilt_down",
    intensity: 0.95,
  },

  // 2. Character Entrance & Aura (10)
  {
    id: "mc_awakening_push",
    label: "MC Awakening Push",
    category: "Character Entrance & Aura",
    description: "Signature protagonist focus push when the main character locks in.",
    baseAnimation: "zoom_in",
    intensity: 1.0,
  },
  {
    id: "hero_silhouette_rise",
    label: "Hero Silhouette Rise",
    category: "Character Entrance & Aura",
    description: "Boots-to-eyes upward reveal for dramatic hero or ally arrivals.",
    baseAnimation: "tilt_up",
    intensity: 1.15,
  },
  {
    id: "villain_menace_tilt",
    label: "Villain Menace Tilt",
    category: "Character Entrance & Aura",
    description: "Canted dutch angle underscoring antagonist dominance and threat.",
    baseAnimation: "dutch_tilt",
    intensity: 1.1,
  },
  {
    id: "cloak_flutter_pan",
    label: "Cloak Flutter Pan",
    category: "Character Entrance & Aura",
    description: "Crisp lateral pan tracking capes, coats, and dramatic cape turns.",
    baseAnimation: "pan_left",
    intensity: 0.95,
  },
  {
    id: "eyes_glow_snap_zoom",
    label: "Eyes Glow Snap Zoom",
    category: "Character Entrance & Aura",
    description: "Fast, intense zoom onto glowing eyes or sudden murderous intent.",
    baseAnimation: "zoom_in",
    intensity: 1.3,
  },
  {
    id: "rival_staredown_lock",
    label: "Rival Staredown Lock",
    category: "Character Entrance & Aura",
    description: "Controlled breathing pulse for tense face-offs before the first blow.",
    baseAnimation: "pulse_beat",
    intensity: 0.9,
  },
  {
    id: "mentor_reveal_pull",
    label: "Mentor Reveal Pull",
    category: "Character Entrance & Aura",
    description: "Pulls back from a close-up to frame a seasoned master in full stance.",
    baseAnimation: "zoom_out",
    intensity: 0.95,
  },
  {
    id: "boss_pressure_pulse",
    label: "Boss Pressure Pulse",
    category: "Character Entrance & Aura",
    description: "Heavy rhythmic throb conveying overwhelming bloodlust or boss pressure.",
    baseAnimation: "pulse_beat",
    intensity: 1.2,
  },
  {
    id: "transfer_student_sweep",
    label: "Transfer Student Sweep",
    category: "Character Entrance & Aura",
    description: "Clean right-pan introduction for new party members or classroom arrivals.",
    baseAnimation: "pan_right",
    intensity: 0.9,
  },
  {
    id: "masked_figure_creep",
    label: "Masked Figure Creep",
    category: "Character Entrance & Aura",
    description: "Tight diagonal push onto cloaked strangers and hidden identities.",
    baseAnimation: "ken_burns_diag",
    intensity: 0.9,
  },

  // 3. Action & Combat (10)
  {
    id: "sword_slash_whip",
    label: "Sword Slash Whip",
    category: "Action & Combat",
    description: "High-velocity lateral whip pan following a lethal blade arc.",
    baseAnimation: "pan_right",
    intensity: 1.35,
  },
  {
    id: "impact_frame_shake",
    label: "Impact Frame Shake",
    category: "Action & Combat",
    description: "Explosive hit-stop burst with damped kinetic tremor on contact.",
    baseAnimation: "impact_shake",
    intensity: 1.2,
  },
  {
    id: "speed_line_rush",
    label: "Speed Line Rush",
    category: "Action & Combat",
    description: "Aggressive forward surge amplifying motion blur and speed lines.",
    baseAnimation: "zoom_in",
    intensity: 1.35,
  },
  {
    id: "parry_clash_jolt",
    label: "Parry Clash Jolt",
    category: "Action & Combat",
    description: "Sharp impact jolt timed for weapon parries and spark clashes.",
    baseAnimation: "impact_shake",
    intensity: 1.05,
  },
  {
    id: "knockback_recoil_pull",
    label: "Knockback Recoil Pull",
    category: "Action & Combat",
    description: "Snappy zoom-out selling the force of a heavy blow or shockwave.",
    baseAnimation: "zoom_out",
    intensity: 1.3,
  },
  {
    id: "dash_blitz_pan_right",
    label: "Dash Blitz Pan Right",
    category: "Action & Combat",
    description: "Rapid rightward tracking pan for blitz steps and flanking dashes.",
    baseAnimation: "pan_right",
    intensity: 1.25,
  },
  {
    id: "dash_blitz_pan_left",
    label: "Dash Blitz Pan Left",
    category: "Action & Combat",
    description: "Rapid leftward tracking pan for counter-dashes and evasive bursts.",
    baseAnimation: "pan_left",
    intensity: 1.25,
  },
  {
    id: "ground_slam_quake",
    label: "Ground Slam Quake",
    category: "Action & Combat",
    description: "Maximum-intensity seismic shake for crater impacts and AoE slams.",
    baseAnimation: "impact_shake",
    intensity: 1.35,
  },
  {
    id: "beam_charge_push",
    label: "Beam Charge Push",
    category: "Action & Combat",
    description: "Focused zoom-in building energy right before a signature blast fires.",
    baseAnimation: "zoom_in",
    intensity: 1.2,
  },
  {
    id: "counter_strike_snap",
    label: "Counter Strike Snap",
    category: "Action & Combat",
    description: "Reversed high-energy dutch tilt for sudden reversals mid-exchange.",
    baseAnimation: "dutch_tilt",
    intensity: 1.25,
    reverse: true,
  },

  // 4. Power-Up & Transformation (10)
  {
    id: "aura_eruption_pulse",
    label: "Aura Eruption Pulse",
    category: "Power-Up & Transformation",
    description: "High-intensity surge pulsing outward as mana or ki ignites.",
    baseAnimation: "pulse_beat",
    intensity: 1.3,
  },
  {
    id: "domain_expand_zoom_out",
    label: "Domain Expand Zoom Out",
    category: "Power-Up & Transformation",
    description: "Expansive pull-back revealing a massive territory or magic circle.",
    baseAnimation: "zoom_out",
    intensity: 1.25,
  },
  {
    id: "system_window_pop",
    label: "System Window Pop",
    category: "Power-Up & Transformation",
    description: "Crisp push-in highlighting RPG status screens and skill notifications.",
    baseAnimation: "zoom_in",
    intensity: 1.1,
  },
  {
    id: "limit_break_tremor",
    label: "Limit Break Tremor",
    category: "Power-Up & Transformation",
    description: "Sustained power-overflow shake as a character shatters their ceiling.",
    baseAnimation: "impact_shake",
    intensity: 1.15,
  },
  {
    id: "eye_activation_macro",
    label: "Eye Activation Macro",
    category: "Power-Up & Transformation",
    description: "Tight macro push on awakening pupils, crests, or ocular techniques.",
    baseAnimation: "zoom_in",
    intensity: 1.25,
  },
  {
    id: "mana_surge_ascend",
    label: "Mana Surge Ascend",
    category: "Power-Up & Transformation",
    description: "Rising vertical sweep tracking ascending aura pillars and levitation.",
    baseAnimation: "tilt_up",
    intensity: 1.2,
  },
  {
    id: "berserk_dutch_cant",
    label: "Berserk Dutch Cant",
    category: "Power-Up & Transformation",
    description: "Aggressive canted tilt capturing unhinged transformation energy.",
    baseAnimation: "dutch_tilt",
    intensity: 1.3,
  },
  {
    id: "sealed_power_unlock",
    label: "Sealed Power Unlock",
    category: "Power-Up & Transformation",
    description: "Heartbeat pulse synced to breaking chains, seals, and hidden forms.",
    baseAnimation: "pulse_beat",
    intensity: 1.15,
  },
  {
    id: "level_up_burst",
    label: "Level Up Burst",
    category: "Power-Up & Transformation",
    description: "Punchy celebratory jolt for stat breakthroughs and rank-up panels.",
    baseAnimation: "impact_shake",
    intensity: 0.95,
  },
  {
    id: "relic_resonance_drift",
    label: "Relic Resonance Drift",
    category: "Power-Up & Transformation",
    description: "Smooth diagonal zoom across glowing artifacts, runes, and cursed blades.",
    baseAnimation: "ken_burns_diag",
    intensity: 1.05,
  },

  // 5. Dialogue & Tension (10)
  {
    id: "cold_threat_lean_in",
    label: "Cold Threat Lean In",
    category: "Dialogue & Tension",
    description: "Subtle, measured zoom-in for chilling lines delivered in calm voice.",
    baseAnimation: "zoom_in",
    intensity: 0.85,
  },
  {
    id: "whisper_close_push",
    label: "Whisper Close Push",
    category: "Dialogue & Tension",
    description: "Intimate slow push for conspiratorial whispers and quiet confessions.",
    baseAnimation: "zoom_in",
    intensity: 0.75,
  },
  {
    id: "interrogation_drift",
    label: "Interrogation Drift",
    category: "Dialogue & Tension",
    description: "Controlled lateral slide between speakers in high-stakes negotiations.",
    baseAnimation: "pan_left",
    intensity: 0.75,
  },
  {
    id: "inner_monologue_float",
    label: "Inner Monologue Float",
    category: "Dialogue & Tension",
    description: "Restrained diagonal drift backing internal thoughts and narration.",
    baseAnimation: "ken_burns_diag",
    intensity: 0.7,
  },
  {
    id: "awkward_beat_hold",
    label: "Awkward Beat Hold",
    category: "Dialogue & Tension",
    description: "Ultra-gentle pulse keeping reaction panels alive during comedic pauses.",
    baseAnimation: "pulse_beat",
    intensity: 0.7,
  },
  {
    id: "secret_overhear_pan",
    label: "Secret Overhear Pan",
    category: "Dialogue & Tension",
    description: "Cautious pan across doorways, pillars, or eavesdropping bystanders.",
    baseAnimation: "pan_right",
    intensity: 0.8,
  },
  {
    id: "smirk_reaction_snap",
    label: "Smirk Reaction Snap",
    category: "Dialogue & Tension",
    description: "Light canted tilt accentuating a knowing grin or sudden realization.",
    baseAnimation: "dutch_tilt",
    intensity: 0.85,
  },
  {
    id: "hesitation_tremble",
    label: "Hesitation Tremble",
    category: "Dialogue & Tension",
    description: "Tight nervous pulse for moments of doubt or unspoken fear.",
    baseAnimation: "pulse_beat",
    intensity: 0.85,
  },
  {
    id: "ultimatum_dutch_tilt",
    label: "Ultimatum Dutch Tilt",
    category: "Dialogue & Tension",
    description: "Reversed angled tilt framing an uncompromising demand or threat.",
    baseAnimation: "dutch_tilt",
    intensity: 1.05,
    reverse: true,
  },
  {
    id: "truth_drop_pull",
    label: "Truth Drop Pull",
    category: "Dialogue & Tension",
    description: "Slow pull-back letting a devastating line of dialogue sink in.",
    baseAnimation: "zoom_out",
    intensity: 0.9,
  },

  // 6. Plot Twist & Cliffhanger (10)
  {
    id: "betrayal_shock_snap",
    label: "Betrayal Shock Snap",
    category: "Plot Twist & Cliffhanger",
    description: "Sharp dutch tilt throwing the composition off-balance on betrayal.",
    baseAnimation: "dutch_tilt",
    intensity: 1.2,
  },
  {
    id: "memory_flash_jolt",
    label: "Memory Flash Jolt",
    category: "Plot Twist & Cliffhanger",
    description: "Sudden impact jolt for repressed memories and trauma flashbacks.",
    baseAnimation: "impact_shake",
    intensity: 0.9,
  },
  {
    id: "dead_silent_zoom_out",
    label: "Dead Silent Zoom Out",
    category: "Plot Twist & Cliffhanger",
    description: "Chillingly smooth pull-back isolating a character after bad news.",
    baseAnimation: "zoom_out",
    intensity: 0.8,
  },
  {
    id: "identity_reveal_tilt",
    label: "Identity Reveal Tilt",
    category: "Plot Twist & Cliffhanger",
    description: "Upward reveal climbing toward the true culprit's unmasked face.",
    baseAnimation: "tilt_up",
    intensity: 1.0,
  },
  {
    id: "timeline_fracture_shake",
    label: "Timeline Fracture Shake",
    category: "Plot Twist & Cliffhanger",
    description: "Reversed shock tremor for regression resets and reality breaks.",
    baseAnimation: "impact_shake",
    intensity: 1.25,
    reverse: true,
  },
  {
    id: "door_open_dread",
    label: "Door Open Dread",
    category: "Plot Twist & Cliffhanger",
    description: "Creeping push-in toward a threshold hiding an unexpected arrival.",
    baseAnimation: "zoom_in",
    intensity: 0.95,
  },
  {
    id: "shadow_behind_creep",
    label: "Shadow Behind Creep",
    category: "Plot Twist & Cliffhanger",
    description: "Lateral drift uncovering someone looming right behind the subject.",
    baseAnimation: "pan_left",
    intensity: 0.85,
  },
  {
    id: "final_page_freeze",
    label: "Final Page Freeze",
    category: "Plot Twist & Cliffhanger",
    description: "Suspenseful rhythmic hold built for end-of-chapter cliffhanger hooks.",
    baseAnimation: "pulse_beat",
    intensity: 0.95,
  },
  {
    id: "twist_reframe_cant",
    label: "Twist Reframe Cant",
    category: "Plot Twist & Cliffhanger",
    description: "Tilts the frame as a hidden clue changes the meaning of the scene.",
    baseAnimation: "dutch_tilt",
    intensity: 1.15,
  },
  {
    id: "chapter_end_pullback",
    label: "Chapter End Pullback",
    category: "Plot Twist & Cliffhanger",
    description: "Dramatic wide pull-back closing out an episode or volume arc.",
    baseAnimation: "zoom_out",
    intensity: 1.1,
  },

  // 7. Emotion & Slice of Life (10)
  {
    id: "heartache_slow_pull",
    label: "Heartache Slow Pull",
    category: "Emotion & Slice of Life",
    description: "Tender, unhurried zoom-out giving space to grief or quiet farewells.",
    baseAnimation: "zoom_out",
    intensity: 0.75,
  },
  {
    id: "warm_memory_drift",
    label: "Warm Memory Drift",
    category: "Emotion & Slice of Life",
    description: "Soft diagonal drift for nostalgic flashbacks and cherished moments.",
    baseAnimation: "ken_burns_diag",
    intensity: 0.75,
  },
  {
    id: "tear_drop_close_in",
    label: "Tear Drop Close In",
    category: "Emotion & Slice of Life",
    description: "Gentle emotional push toward trembling eyes and quiet vulnerability.",
    baseAnimation: "zoom_in",
    intensity: 0.8,
  },
  {
    id: "nostalgia_sunset_pan",
    label: "Nostalgia Sunset Pan",
    category: "Emotion & Slice of Life",
    description: "Warm rightward glide across golden-hour skies and school walks home.",
    baseAnimation: "pan_right",
    intensity: 0.75,
  },
  {
    id: "comedy_chibi_bounce",
    label: "Comedy Chibi Bounce",
    category: "Emotion & Slice of Life",
    description: "Playful rhythmic pulse suited for chibi gags and deadpan reactions.",
    baseAnimation: "pulse_beat",
    intensity: 1.1,
  },
  {
    id: "embarrassed_tilt_away",
    label: "Embarrassed Tilt Away",
    category: "Emotion & Slice of Life",
    description: "Light reversed canted tilt for flustered reactions and romance beats.",
    baseAnimation: "dutch_tilt",
    intensity: 0.8,
    reverse: true,
  },
  {
    id: "reunion_embrace_push",
    label: "Reunion Embrace Push",
    category: "Emotion & Slice of Life",
    description: "Heartfelt push-in celebrating emotional reunions and hard-won relief.",
    baseAnimation: "zoom_in",
    intensity: 0.9,
  },
  {
    id: "gentle_breeze_glide",
    label: "Gentle Breeze Glide",
    category: "Emotion & Slice of Life",
    description: "Calm leftward float matching drifting petals, hair, or curtains.",
    baseAnimation: "pan_left",
    intensity: 0.7,
  },
  {
    id: "coffee_shop_pan",
    label: "Coffee Shop Pan",
    category: "Emotion & Slice of Life",
    description: "Relaxed tabletop pan for casual catch-ups and breather scenes.",
    baseAnimation: "pan_right",
    intensity: 0.7,
  },
  {
    id: "quiet_resolve_hold",
    label: "Quiet Resolve Hold",
    category: "Emotion & Slice of Life",
    description: "Steady low-amplitude pulse for silent determination before departure.",
    baseAnimation: "pulse_beat",
    intensity: 0.75,
  },

  // 8. Mystery & Horror (10)
  {
    id: "cursed_hallway_creep",
    label: "Cursed Hallway Creep",
    category: "Mystery & Horror",
    description: "Eerie forward crawl down dimly lit corridors and abandoned wards.",
    baseAnimation: "zoom_in",
    intensity: 0.9,
  },
  {
    id: "flicker_stalker_shake",
    label: "Flicker Stalker Shake",
    category: "Mystery & Horror",
    description: "Unnerving micro-tremor for sudden apparitions and flickering lights.",
    baseAnimation: "impact_shake",
    intensity: 0.85,
  },
  {
    id: "bloodstain_reveal_tilt",
    label: "Bloodstain Reveal Tilt",
    category: "Mystery & Horror",
    description: "Downward tilt uncovering crime-scene clues or ominous trails.",
    baseAnimation: "tilt_down",
    intensity: 1.05,
  },
  {
    id: "watching_eyes_zoom",
    label: "Watching Eyes Zoom",
    category: "Mystery & Horror",
    description: "Unsettling push onto eyes peeking through cracks, crowds, or darkness.",
    baseAnimation: "zoom_in",
    intensity: 1.15,
  },
  {
    id: "fog_emergence_drift",
    label: "Fog Emergence Drift",
    category: "Mystery & Horror",
    description: "Reversed diagonal drift as silhouettes materialize out of thick mist.",
    baseAnimation: "ken_burns_diag",
    intensity: 0.85,
    reverse: true,
  },
  {
    id: "paranoid_dutch_sway",
    label: "Paranoid Dutch Sway",
    category: "Mystery & Horror",
    description: "Disorienting tilted frame conveying madness, curse, or dread.",
    baseAnimation: "dutch_tilt",
    intensity: 1.2,
  },
  {
    id: "basement_descent_tilt",
    label: "Basement Descent Tilt",
    category: "Mystery & Horror",
    description: "Slow downward camera descent into cellars, tombs, and traps.",
    baseAnimation: "tilt_down",
    intensity: 1.15,
  },
  {
    id: "glitch_dread_pulse",
    label: "Glitch Dread Pulse",
    category: "Mystery & Horror",
    description: "Sharp anxious heartbeat pulse for supernatural anomalies and curses.",
    baseAnimation: "pulse_beat",
    intensity: 1.25,
  },
  {
    id: "mirror_reflection_pan",
    label: "Mirror Reflection Pan",
    category: "Mystery & Horror",
    description: "Creepy lateral pan across reflective glass, water, or distorted mirrors.",
    baseAnimation: "pan_left",
    intensity: 0.9,
  },
  {
    id: "unseen_presence_pull",
    label: "Unseen Presence Pull",
    category: "Mystery & Horror",
    description: "Slow pull-back exposing empty space around an oblivious character.",
    baseAnimation: "zoom_out",
    intensity: 0.85,
  },

  // 9. Recap Pacing & Transitions (10)
  {
    id: "recap_hook_punch",
    label: "Recap Hook Punch",
    category: "Recap Pacing & Transitions",
    description: "Attention-grabbing opening jolt built for the first 3 seconds of a recap.",
    baseAnimation: "impact_shake",
    intensity: 1.0,
  },
  {
    id: "timeskip_sweep_right",
    label: "Timeskip Sweep Right",
    category: "Recap Pacing & Transitions",
    description: "Brisk forward pan signaling days, months, or years passing.",
    baseAnimation: "pan_right",
    intensity: 1.15,
  },
  {
    id: "flashback_ease_in",
    label: "Flashback Ease In",
    category: "Recap Pacing & Transitions",
    description: "Smooth transition push dipping back into earlier timeline events.",
    baseAnimation: "zoom_in",
    intensity: 0.85,
  },
  {
    id: "chapter_bridge_pan",
    label: "Chapter Bridge Pan",
    category: "Recap Pacing & Transitions",
    description: "Clean leftward transition connecting adjacent chapters seamlessly.",
    baseAnimation: "pan_left",
    intensity: 1.05,
  },
  {
    id: "montage_rapid_push",
    label: "Montage Rapid Push",
    category: "Recap Pacing & Transitions",
    description: "Energetic push-in keeping training arcs and fast recaps moving.",
    baseAnimation: "zoom_in",
    intensity: 1.25,
  },
  {
    id: "escalation_step_in",
    label: "Escalation Step In",
    category: "Recap Pacing & Transitions",
    description: "Driving rhythmic pulse ratcheting up stakes across consecutive beats.",
    baseAnimation: "pulse_beat",
    intensity: 1.05,
  },
  {
    id: "narrator_aside_drift",
    label: "Narrator Aside Drift",
    category: "Recap Pacing & Transitions",
    description: "Balanced diagonal drift for recapper commentary and plot summaries.",
    baseAnimation: "ken_burns_diag",
    intensity: 0.8,
  },
  {
    id: "lore_infodump_glide",
    label: "Lore Infodump Glide",
    category: "Recap Pacing & Transitions",
    description: "Steady pan keeping exposition maps, guilds, and rules readable.",
    baseAnimation: "pan_right",
    intensity: 0.85,
  },
  {
    id: "epilogue_fade_pull",
    label: "Epilogue Fade Pull",
    category: "Recap Pacing & Transitions",
    description: "Calm pull-out wrapping up arc conclusions and aftermath narration.",
    baseAnimation: "zoom_out",
    intensity: 0.85,
  },
  {
    id: "next_episode_tease",
    label: "Next Episode Tease",
    category: "Recap Pacing & Transitions",
    description: "Stylized tilt leaving viewers hooked on what comes next.",
    baseAnimation: "dutch_tilt",
    intensity: 1.0,
  },

  // 10. Webtoon & Vertical Scroll (10)
  {
    id: "scroll_drop_down",
    label: "Scroll Drop Down",
    category: "Webtoon & Vertical Scroll",
    description: "Classic vertical webtoon downward scroll following tall action strips.",
    baseAnimation: "tilt_down",
    intensity: 1.2,
  },
  {
    id: "scroll_climb_up",
    label: "Scroll Climb Up",
    category: "Webtoon & Vertical Scroll",
    description: "Vertical upward scroll revealing towering monsters or skyward leaps.",
    baseAnimation: "tilt_up",
    intensity: 1.2,
  },
  {
    id: "tall_panel_descend",
    label: "Tall Panel Descend",
    category: "Webtoon & Vertical Scroll",
    description: "Measured top-to-bottom read across stacked speech bubbles.",
    baseAnimation: "tilt_down",
    intensity: 1.0,
  },
  {
    id: "skyfall_plunge_tilt",
    label: "Skyfall Plunge Tilt",
    category: "Webtoon & Vertical Scroll",
    description: "Fast downward plunge matching diving attacks and falling scenes.",
    baseAnimation: "tilt_down",
    intensity: 1.35,
  },
  {
    id: "staircase_ascend_tilt",
    label: "Staircase Ascend Tilt",
    category: "Webtoon & Vertical Scroll",
    description: "Smooth bottom-to-top climb for vertical staircases and cliff faces.",
    baseAnimation: "tilt_up",
    intensity: 1.0,
  },
  {
    id: "split_panel_traverse",
    label: "Split Panel Traverse",
    category: "Webtoon & Vertical Scroll",
    description: "Diagonal path crossing staggered multi-beat webtoon gutters.",
    baseAnimation: "ken_burns_diag",
    intensity: 1.15,
  },
  {
    id: "vertical_climax_rise",
    label: "Vertical Climax Rise",
    category: "Webtoon & Vertical Scroll",
    description: "Dramatic upward surge ending on a climax splash frame.",
    baseAnimation: "tilt_up",
    intensity: 1.3,
  },
  {
    id: "abyss_gaze_down",
    label: "Abyss Gaze Down",
    category: "Webtoon & Vertical Scroll",
    description: "Top-down tilt peering into chasms, portals, or dungeon depths.",
    baseAnimation: "tilt_down",
    intensity: 1.1,
  },
  {
    id: "tower_peek_up",
    label: "Tower Peek Up",
    category: "Webtoon & Vertical Scroll",
    description: "Gentle upward pan scanning tall towers, trees, or monoliths.",
    baseAnimation: "tilt_up",
    intensity: 0.9,
  },
  {
    id: "long_strip_glide",
    label: "Long Strip Glide",
    category: "Webtoon & Vertical Scroll",
    description: "Silky slow downward glide tailored for vertical-scroll dialogue strips.",
    baseAnimation: "tilt_down",
    intensity: 0.85,
  },
] as const satisfies readonly MotionPresetDefinition[];

export type MotionPresetId = (typeof MOTION_PRESETS)[number]["id"];

export interface MotionPreset {
  id: MotionPresetId;
  label: string;
  category: MotionPresetCategory;
  description: string;
  baseAnimation: BaseMotionType;
  intensity: number;
  reverse?: boolean;
}

export const MOTION_PRESET_IDS = MOTION_PRESETS.map(
  (preset) => preset.id,
) as unknown as readonly MotionPresetId[];

export const DEFAULT_MOTION_PRESET_ID: MotionPresetId = "mc_awakening_push";

const PRESETS_BY_ID = new Map<string, MotionPreset>(
  MOTION_PRESETS.map((preset) => [preset.id, preset]),
);

const BASE_MOTION_SET = new Set<string>(BASE_MOTION_TYPES);

const BASE_MOTION_LABELS: Record<BaseMotionType, string> = {
  zoom_in: "Zoom in",
  zoom_out: "Zoom out",
  pan_left: "Pan left",
  pan_right: "Pan right",
  impact_shake: "Impact shake",
  tilt_up: "Tilt up",
  tilt_down: "Tilt down",
  dutch_tilt: "Dutch tilt",
  ken_burns_diag: "Ken Burns diagonal",
  pulse_beat: "Pulse beat",
};

export function getMotionPreset(motion: string): MotionPreset | undefined {
  return PRESETS_BY_ID.get(motion);
}

export function getMotionPresetLabel(motion: string): string {
  const preset = PRESETS_BY_ID.get(motion);
  if (preset) {
    return preset.label;
  }
  if (BASE_MOTION_SET.has(motion)) {
    return BASE_MOTION_LABELS[motion as BaseMotionType];
  }
  return motion;
}

export function resolveMotionAnimation(motion: string): {
  baseAnimation: BaseMotionType;
  intensity: number;
  reverse: boolean;
} {
  const preset = PRESETS_BY_ID.get(motion);
  if (preset) {
    return {
      baseAnimation: preset.baseAnimation,
      intensity: preset.intensity,
      reverse: Boolean(preset.reverse),
    };
  }
  if (BASE_MOTION_SET.has(motion)) {
    return {
      baseAnimation: motion as BaseMotionType,
      intensity: 1,
      reverse: false,
    };
  }
  return {
    baseAnimation: "zoom_in",
    intensity: 1,
    reverse: false,
  };
}

export interface MotionTransform {
  scale: number;
  panX: number;
  panY: number;
  rotateDeg: number;
  shakeX: number;
  shakeY: number;
}

export interface ComputeMotionTransformOptions {
  reducedMotion?: boolean;
  cameraShake?: boolean;
  tone?: "Dramatic" | "Suspense" | "Action";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * clamp(t, 0, 1);
}

export function computeMotionTransform(
  motion: string,
  progress: number,
  frame: number,
  durationInFrames: number,
  options: ComputeMotionTransformOptions = {},
): MotionTransform {
  if (options.reducedMotion) {
    return {
      scale: 1,
      panX: 0,
      panY: 0,
      rotateDeg: 0,
      shakeX: 0,
      shakeY: 0,
    };
  }

  const { baseAnimation, intensity, reverse } = resolveMotionAnimation(motion);
  const p = clamp(progress, 0, 1);
  const safeDuration = Math.max(1, durationInFrames);
  const safeIntensity = clamp(intensity, 0.7, 1.35);
  const dir = reverse ? -1 : 1;

  let computedScale = 1.0;
  let panX = 0;
  let panY = 0;
  let rotateDeg = 0;
  let shakeX = 0;
  let shakeY = 0;

  switch (baseAnimation) {
    case "zoom_out": {
      const span = clamp(0.08 * safeIntensity, 0.06, 0.1);
      const start = 1.0 + span;
      const end = 1.0;
      computedScale = reverse ? lerp(end, start, p) : lerp(start, end, p);
      break;
    }
    case "pan_left": {
      const mag = clamp(2.0 * safeIntensity, 1.4, 2.8);
      panX = dir * lerp(mag, -mag, p);
      computedScale = lerp(1.06, 1.09, p);
      break;
    }
    case "pan_right": {
      const mag = clamp(2.0 * safeIntensity, 1.4, 2.8);
      panX = dir * lerp(-mag, mag, p);
      computedScale = lerp(1.06, 1.09, p);
      break;
    }
    case "impact_shake": {
      const peakScale = clamp(1.04 + 0.05 * safeIntensity, 1.07, 1.1);
      if (frame <= 12) {
        computedScale = lerp(peakScale, 1.05, frame / 12);
      } else {
        computedScale = lerp(
          1.05,
          1.04,
          (frame - 12) / Math.max(1, safeDuration - 12),
        );
      }
      const burstDecay = frame >= 28 ? 0.25 : lerp(1, 0.25, frame / 28);
      const ampX = Math.min(5, 4.2 * safeIntensity);
      const ampY = Math.min(5, 3.2 * safeIntensity);
      shakeX = dir * Math.sin(frame * 2.9) * ampX * burstDecay;
      shakeY = dir * Math.cos(frame * 3.7) * ampY * burstDecay;
      break;
    }
    case "tilt_up": {
      const mag = clamp(2.0 * safeIntensity, 1.4, 2.8);
      panY = dir * lerp(mag, -mag, p);
      computedScale = lerp(1.06, 1.09, p);
      break;
    }
    case "tilt_down": {
      const mag = clamp(2.0 * safeIntensity, 1.4, 2.8);
      panY = dir * lerp(-mag, mag, p);
      computedScale = lerp(1.06, 1.09, p);
      break;
    }
    case "dutch_tilt": {
      const maxDeg = clamp(1.3 * safeIntensity, 0.8, 1.7);
      rotateDeg = dir * lerp(0.45 * maxDeg, maxDeg, p);
      computedScale = lerp(1.05, 1.1, p);
      break;
    }
    case "ken_burns_diag": {
      const magX = clamp(1.8 * safeIntensity, 1.2, 2.5);
      const magY = clamp(1.6 * safeIntensity, 1.1, 2.3);
      panX = dir * lerp(-magX, magX, p);
      panY = dir * lerp(magY, -magY, p);
      computedScale = lerp(1.06, 1.1, p);
      break;
    }
    case "pulse_beat": {
      const wave = 0.5 - 0.5 * Math.cos(p * Math.PI * 3);
      const factor = reverse ? 1 - wave : wave;
      computedScale = 1.0 + clamp(0.08 * safeIntensity, 0.05, 0.1) * factor;
      break;
    }
    case "zoom_in":
    default: {
      const span = clamp(0.08 * safeIntensity, 0.06, 0.1);
      const start = 1.0;
      const end = 1.0 + span;
      computedScale = reverse ? lerp(end, start, p) : lerp(start, end, p);
      break;
    }
  }

  if (
    baseAnimation !== "impact_shake" &&
    options.cameraShake &&
    options.tone === "Action"
  ) {
    shakeX = Math.sin(frame * 2.7) * 3.5;
    shakeY = Math.cos(frame * 3.1) * 2.5;
  }

  panX = clamp(panX, -2.8, 2.8);
  panY = clamp(panY, -2.8, 2.8);
  rotateDeg = clamp(rotateDeg, -1.7, 1.7);
  shakeX = clamp(shakeX, -5, 5);
  shakeY = clamp(shakeY, -5, 5);

  const hasShake =
    shakeX !== 0 || shakeY !== 0 || baseAnimation === "impact_shake";
  const maxPanMargin = Math.max(Math.abs(panX), Math.abs(panY)) / 100;
  const needsOverscan = maxPanMargin > 0 || rotateDeg !== 0 || hasShake;
  const minScale = needsOverscan
    ? 1.02 +
      2 * maxPanMargin +
      (rotateDeg !== 0 ? 0.03 : 0) +
      (hasShake ? 0.02 : 0)
    : 1.0;

  return {
    scale: clamp(Math.max(computedScale, minScale), 1.0, 1.1),
    panX,
    panY,
    rotateDeg,
    shakeX,
    shakeY,
  };
}

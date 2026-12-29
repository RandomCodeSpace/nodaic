package markdown

import "strings"

// The names here are those of pymdownx.emoji (MIT License, Copyright 2017 Isaac Muse) that goldmark-emoji does not
// have. Each line has the sign and its names.
const moreEmojis = `
🎟 admission_tickets
🛬 airplane_arriving
🛫 airplane_departure
🛩 airplane_small
👾 alien_monster
🗯 anger_right
😠 angry_face
📶 antenna_bars
🏹 archery
⚛ atom
🚗 automobile
👼 baby_angel
🔙 back_arrow
🤚 back_of_hand
🎒 backpack
🦲 bald
🗳 ballot_box_with_ballot
💈 barber_pole
🏖 beach beach_with_umbrella
💓 beating_heart
🍺 beer_mug
🛎 bellhop
🍱 bento_box
🚲 bicycle
☣ biohazard_sign
🎂 birthday_cake
👱‍♂️ blond-haired_man
👱‍♀️ blond-haired_woman
🔵 blue_circle
🍾 bottle_with_popping_cork
🥊 boxing_gloves
🧱 brick
🩲 briefs
⛓️‍💥 broken_chain
🍄‍🟫 brown_mushroom
🚅 bullet_train
🚏 bus_stop
🗓 calendar_spiral spiral_calendar_pad
🤙 call_me
📸 camera_with_flash
🗃 card_box
🎏 carp_streamer
🏰 castle
🐱 cat_face
🥂 champagne_glass clinking_glass
✔ check_mark
🧀 cheese_wedge
🚬 cigarette
Ⓜ circled_m
🌆 city_dusk
🎬 clapper_board
🕰 clock mantlepiece_clock
🌩 cloud_lightning
🌧 cloud_rain
🌨 cloud_snow
🌪 cloud_tornado cloud_with_tornado
🤡 clown
♣ club_suit
👝 clutch_bag
🗜 compression
💽 computer_disk
😕 confused_face
🏗 construction_site
🍚 cooked_rice
🍳 cooking
🛋 couch
👨‍❤️‍👨 couple_mm couple_with_heart_mm
👩‍❤️‍👩 couple_with_heart_ww couple_ww
🐮 cow_face
🤠 cowboy face_with_cowboy_hat
🏏 cricket_bat_ball
✝ cross
❌ cross_mark
🛳 cruise_ship
😿 crying_cat
😢 crying_face
🦱 curly_hair curly_haired
🍛 curry_rice
🗡 dagger_knife
💨 dashing_away
🖥 desktop
♦ diamond_suit
🎯 direct_hit
🗂 dividers
🐶 dog_face
⏸ double_vertical_bar
🕊 dove_of_peace
⬇ down_arrow
🤤 drool
🥁 drum_with_drumsticks
📧 e_mail
🌽 ear_of_corn
🕗 eight_oclock
🕣 eight_thirty
⏏ eject eject_symbol
🕚 eleven_oclock
🕦 eleven_thirty
🔚 end_arrow
💶 euro_banknote
🐑 ewe
🤰 expecting_woman
👁‍🗨 eye_in_speech_bubble
🤮 face_vomiting
🫩 face_with_bags_under_eyes
🤭 face_with_hand_over_mouth
🧐 face_with_monocle
🤨 face_with_raised_eyebrow
🤬 face_with_symbols_over_mouth
🧑‍🧑‍🧒 family_adult_adult_child
🧑‍🧑‍🧒‍🧒 family_adult_adult_child_child
🧑‍🧒 family_adult_child
🧑‍🧒‍🧒 family_adult_child_child
👨‍👨‍👦 family_mmb
👨‍👨‍👦‍👦 family_mmbb
👨‍👨‍👧 family_mmg
👨‍👨‍👧‍👦 family_mmgb
👨‍👨‍👧‍👧 family_mmgg
👨‍👩‍👦‍👦 family_mwbb
👨‍👩‍👧 family_mwg
👨‍👩‍👧‍👦 family_mwgb
👨‍👩‍👧‍👧 family_mwgg
👩‍👩‍👦 family_wwb
👩‍👩‍👦‍👦 family_wwbb
👩‍👩‍👧 family_wwg
👩‍👩‍👧‍👦 family_wwgb
👩‍👩‍👧‍👧 family_wwgg
📠 fax_machine
😨 fearful_face
🤺 fencer fencing
🎞 film_frames
🫆 fingerprint
🤞 fingers_crossed hand_with_index_and_middle_finger_crossed
🥇 first_place first_place_medal
🎣 fishing_pole
🕔 five_oclock
🕠 five_thirty
🇦🇨 ac flag_ac
🇦🇩 ad flag_ad
🇦🇪 ae flag_ae
🇦🇫 af flag_af
🇦🇬 ag flag_ag
🇦🇮 ai flag_ai
🇦🇱 al flag_al
🇦🇲 am flag_am
🇦🇴 ao flag_ao
🇦🇶 aq flag_aq
🇦🇷 ar flag_ar
🇦🇸 as flag_as
🇦🇹 at flag_at
🇦🇺 au flag_au
🇦🇼 aw flag_aw
🇦🇽 ax flag_ax
🇦🇿 az flag_az
🇧🇦 ba flag_ba
🇧🇧 bb flag_bb
🇧🇩 bd flag_bd
🇧🇪 be flag_be
🇧🇫 bf flag_bf
🇧🇬 bg flag_bg
🇧🇭 bh flag_bh
🇧🇮 bi flag_bi
🇧🇯 bj flag_bj
🇧🇱 bl flag_bl
🏴 flag_black waving_black_flag
🇧🇲 bm flag_bm
🇧🇳 bn flag_bn
🇧🇴 bo flag_bo
🇧🇶 bq flag_bq
🇧🇷 br flag_br
🇧🇸 bs flag_bs
🇧🇹 bt flag_bt
🇧🇻 bv flag_bv
🇧🇼 bw flag_bw
🇧🇾 by flag_by
🇧🇿 bz flag_bz
🇨🇦 ca flag_ca
🇨🇨 cc flag_cc
🇨🇩 congo flag_cd
🇨🇫 cf flag_cf
🇨🇬 cg flag_cg
🇨🇭 ch flag_ch
🇨🇮 ci flag_ci
🇨🇰 ck flag_ck
🇨🇱 flag_cl
🇨🇲 cm flag_cm
🇨🇳 flag_cn
🇨🇴 co flag_co
🇨🇵 cp flag_cp
🇨🇷 cr flag_cr
🇨🇺 cu flag_cu
🇨🇻 cv flag_cv
🇨🇼 cw flag_cw
🇨🇽 cx flag_cx
🇨🇾 cy flag_cy
🇨🇿 cz flag_cz
🇩🇪 flag_de
🇩🇬 dg flag_dg
🇩🇯 dj flag_dj
🇩🇰 dk flag_dk
🇩🇲 dm flag_dm
🇩🇴 do flag_do
🇩🇿 dz flag_dz
🇪🇦 ea flag_ea
🇪🇨 ec flag_ec
🇪🇪 ee flag_ee
🇪🇬 eg flag_eg
🇪🇭 eh flag_eh
🇪🇷 er flag_er
🇪🇸 flag_es
🇪🇹 et flag_et
🇪🇺 flag_eu
🇫🇮 fi flag_fi
🇫🇯 fj flag_fj
🇫🇰 fk flag_fk
🇫🇲 flag_fm fm
🇫🇴 flag_fo fo
🇫🇷 flag_fr
🇬🇦 flag_ga ga
🇬🇧 flag_gb
🇬🇩 flag_gd gd
🇬🇪 flag_ge ge
🇬🇫 flag_gf gf
🇬🇬 flag_gg gg
🇬🇭 flag_gh gh
🇬🇮 flag_gi gi
🇬🇱 flag_gl gl
🇬🇲 flag_gm gm
🇬🇳 flag_gn gn
🇬🇵 flag_gp gp
🇬🇶 flag_gq gq
🇬🇷 flag_gr gr
🇬🇸 flag_gs gs
🇬🇹 flag_gt gt
🇬🇺 flag_gu gu
🇬🇼 flag_gw gw
🇬🇾 flag_gy gy
🇭🇰 flag_hk hk
🇭🇲 flag_hm hm
🇭🇳 flag_hn hn
🇭🇷 flag_hr hr
🇭🇹 flag_ht ht
🇭🇺 flag_hu hu
🇮🇨 flag_ic ic
🇮🇩 flag_id
🇮🇪 flag_ie ie
🇮🇱 flag_il il
🇮🇲 flag_im im
🇮🇳 flag_in in
⛳ flag_in_hole
🇮🇴 flag_io io
🇮🇶 flag_iq iq
🇮🇷 flag_ir ir
🇮🇸 flag_is is
🇮🇹 flag_it
🇯🇪 flag_je je
🇯🇲 flag_jm jm
🇯🇴 flag_jo jo
🇯🇵 flag_jp
🇰🇪 flag_ke ke
🇰🇬 flag_kg kg
🇰🇭 flag_kh kh
🇰🇮 flag_ki ki
🇰🇲 flag_km km
🇰🇳 flag_kn kn
🇰🇵 flag_kp kp
🇰🇷 flag_kr
🇰🇼 flag_kw kw
🇰🇾 flag_ky ky
🇰🇿 flag_kz kz
🇱🇦 flag_la la
🇱🇧 flag_lb lb
🇱🇨 flag_lc lc
🇱🇮 flag_li li
🇱🇰 flag_lk lk
🇱🇷 flag_lr lr
🇱🇸 flag_ls ls
🇱🇹 flag_lt lt
🇱🇺 flag_lu lu
🇱🇻 flag_lv lv
🇱🇾 flag_ly ly
🇲🇦 flag_ma ma
🇲🇨 flag_mc mc
🇲🇩 flag_md md
🇲🇪 flag_me me
🇲🇫 flag_mf mf
🇲🇬 flag_mg mg
🇲🇭 flag_mh mh
🇲🇰 flag_mk mk
🇲🇱 flag_ml ml
🇲🇲 flag_mm mm
🇲🇳 flag_mn mn
🇲🇴 flag_mo mo
🇲🇵 flag_mp mp
🇲🇶 flag_mq mq
🇲🇷 flag_mr mr
🇲🇸 flag_ms ms
🇲🇹 flag_mt mt
🇲🇺 flag_mu mu
🇲🇻 flag_mv mv
🇲🇼 flag_mw mw
🇲🇽 flag_mx mx
🇲🇾 flag_my my
🇲🇿 flag_mz mz
🇳🇦 flag_na na
🇳🇨 flag_nc nc
🇳🇪 flag_ne ne
🇳🇫 flag_nf nf
🇳🇬 flag_ng
🇳🇮 flag_ni ni
🇳🇱 flag_nl nl
🇳🇴 flag_no no
🇳🇵 flag_np np
🇳🇷 flag_nr nr
🇳🇺 flag_nu nu
🇳🇿 flag_nz nz
🇴🇲 flag_om
🇵🇦 flag_pa pa
🇵🇪 flag_pe pe
🇵🇫 flag_pf pf
🇵🇬 flag_pg pg
🇵🇭 flag_ph ph
🇵🇰 flag_pk pk
🇵🇱 flag_pl pl
🇵🇲 flag_pm pm
🇵🇳 flag_pn pn
🇵🇷 flag_pr pr
🇵🇸 flag_ps ps
🇵🇹 flag_pt pt
🇵🇼 flag_pw pw
🇵🇾 flag_py py
🇶🇦 flag_qa qa
🇷🇪 flag_re re
🇷🇴 flag_ro ro
🇷🇸 flag_rs rs
🇷🇺 flag_ru
🇷🇼 flag_rw rw
🇸🇦 flag_sa saudi saudiarabia
🇨🇶 flag_sark
🇸🇧 flag_sb sb
🇸🇨 flag_sc sc
🇸🇩 flag_sd sd
🇸🇪 flag_se se
🇸🇬 flag_sg sg
🇸🇭 flag_sh sh
🇸🇮 flag_si si
🇸🇯 flag_sj sj
🇸🇰 flag_sk sk
🇸🇱 flag_sl sl
🇸🇲 flag_sm sm
🇸🇳 flag_sn sn
🇸🇴 flag_so so
🇸🇷 flag_sr sr
🇸🇸 flag_ss ss
🇸🇹 flag_st st
🇸🇻 flag_sv sv
🇸🇽 flag_sx sx
🇸🇾 flag_sy sy
🇸🇿 flag_sz sz
🇹🇦 flag_ta ta
🇹🇨 flag_tc tc
🇹🇩 flag_td td
🇹🇫 flag_tf tf
🇹🇬 flag_tg tg
🇹🇭 flag_th th
🇹🇯 flag_tj tj
🇹🇰 flag_tk tk
🇹🇱 flag_tl tl
🇹🇲 flag_tm
🇹🇳 flag_tn tn
🇹🇴 flag_to to
🇹🇷 flag_tr
🇹🇹 flag_tt tt
🇹🇻 flag_tv
🇹🇼 flag_tw tw
🇹🇿 flag_tz tz
🇺🇦 flag_ua ua
🇺🇬 flag_ug ug
🇺🇲 flag_um um
🇺🇸 flag_us
🇺🇾 flag_uy uy
🇺🇿 flag_uz uz
🇻🇦 flag_va va
🇻🇨 flag_vc vc
🇻🇪 flag_ve ve
🇻🇬 flag_vg vg
🇻🇮 flag_vi vi
🇻🇳 flag_vn vn
🇻🇺 flag_vu vu
🇼🇫 flag_wf wf
🏳 flag_white waving_white_flag
🇼🇸 flag_ws ws
🇽🇰 flag_xk xk
🇾🇪 flag_ye ye
🇾🇹 flag_yt yt
🇿🇦 flag_za za
🇿🇲 flag_zm zm
🇿🇼 flag_zw zw
🔥 flame
🍮 flan pudding
⚜ fleur-de-lis
💪 flexed_biceps
😳 flushed_face
🙏 folded_hands
🍽 fork_and_knife_with_plate fork_knife_plate
🕓 four_oclock
🕟 four_thirty
🦊 fox
🖼 frame_photo frame_with_picture
🥖 french_bread
🍟 french_fries
☹ frowning2 white_frowning_face
⛽ fuel_pump
🏳️‍🌈 gay_pride_flag
💎 gem_stone
👓 glasses
🌟 glowing_star
🥅 goal
👺 goblin
👵 grandma old_woman
😺 grinning_cat
😀 grinning_face
💗 growing_heart
⚒ hammer_pick
🖐 hand_splayed
🪉 harp
🤕 head_bandage
🙂‍↔️ head_shaking_horizontally
🙂‍↕️ head_shaking_vertically
🎧 headphone
❣ heart_exclamation heavy_heart_exclamation_mark_ornament
♥ heart_suit
⛑ helmet_with_cross helmet_with_white_cross
⚡ high_voltage
🏒 hockey
🏘 homes house_buildings
🐴 horse_face
☕ hot_beverage
🌭 hot_dog
♨ hot_springs
🏚 derelict_house_building house_abandoned
🤗 hugging hugging_face
😯 hushed_face
ℹ information
🔢 input_numbers
🔣 input_symbols
🏝 island
🃏 joker
🥋 karate_uniform
🛶 kayak
🗝 key2
*⃣ keycap_asterisk
💋 kiss_mark
👨‍❤️‍💋‍👨 couplekiss_mm kiss_man_man kiss_mm
👩‍❤️‍💋‍👨 kiss_woman_man
👩‍❤️‍💋‍👩 couplekiss_ww kiss_ww
😗 kissing_face
🔪 kitchen_knife
🥝 kiwi kiwifruit
🪾 leafless_tree
⬅ left_arrow
🤛 left_facing_fist left_fist
🕴 levitate man_in_business_suit_levitating
🤥 liar
💡 light_bulb
🍋‍🟩 lime
🖇 linked_paperclips
🦁 lion_face
🔒 locked
🚂 locomotive
🖍 lower_left_crayon
🖌 lower_left_paintbrush
🕺 male_dancer
👨‍🦲 man_bald
🚴‍♂️ man_biking
⛹️‍♂️ man_bouncing_ball
🙇‍♂️ man_bowing
🧗‍♂️ man_climbing
👷‍♂️ man_construction_worker
👨‍🦱 man_curly_haired
🕵️‍♂️ man_detective
🧝‍♂️ man_elf
🧚‍♂️ man_fairy
🙍‍♂️ man_frowning
🧞‍♂️ man_genie
🙅‍♂️ man_gesturing_no
🙆‍♂️ man_gesturing_ok
💆‍♂️ man_getting_face_massage
💇‍♂️ man_getting_haircut
🏌️‍♂️ man_golfing
💂‍♂️ man_guard
🧘‍♂️ man_in_lotus_position
👨‍🦽‍➡️ man_in_manual_wheelchair_facing_right
👨‍🦼‍➡️ man_in_motorized_wheelchair_facing_right
👨‍🎄 man_in_santa_hat
🧖‍♂️ man_in_steamy_room
🧎‍♂️ man_kneeling
🧎‍♂️‍➡️ man_kneeling_facing_right
🏋️‍♂️ man_lifting_weights
🧙‍♂️ man_mage
🚵‍♂️ man_mountain_biking
👮‍♂️ man_police_officer
🙎‍♂️ man_pouting
🙋‍♂️ man_raising_hand
👨‍🦰 man_red_hair man_red_haired
🚣‍♂️ man_rowing_boat
🏃‍♂️ man_running
🏃‍♂️‍➡️ man_running_facing_right
🧍‍♂️ man_standing
🦸‍♂️ man_superhero
🦹‍♂️ man_supervillain
🏄‍♂️ man_surfing
🏊‍♂️ man_swimming
💁‍♂️ man_tipping_hand
🧛‍♂️ man_vampire
🚶‍♂️ man_walking
🚶‍♂️‍➡️ man_walking_facing_right
👳‍♂️ man_wearing_turban
👨‍🦳 man_white_haired
👲 man_with_chinese_cap
👨‍🦯‍➡️ man_with_white_cane_facing_right
🧟‍♂️ man_zombie
🗺 map
🗾 map_of_japan
🏅 medal sports_medal
📣 megaphone
👯‍♂️ men_with_bunny_ears_partying
🚹 mens_room
🎙 microphone2
🎖 military_medal
🥛 glass_of_milk milk
🗿 moai
📱 mobile_phone
💰 money_bag
🤑 money_mouth
🤶 mother_christmas
🛵 motorbike
🛥 motorboat
🐭 mouse_face
🖱 mouse_three_button three_button_mouse
👄 mouth
🎶 musical_notes
🔇 muted_speaker
💅 nail_polish
🤓 nerd
🌚 new_moon_face
🗞 newspaper2 rolled_up_newspaper
🕘 nine_oclock
🕤 nine_thirty
🚯 no_littering
🗒 notepad_spiral spiral_note_pad
🛑 octagonal_sign
👹 ogre
🛢 oil
👴 old_man
🧓 older_person
🕉 om_symbol
🔛 on_arrow
👊 oncoming_fist
🕐 one_oclock
🕜 one_thirty
💿 optical_disk
🥘 paella
🐼 panda
🏞 park
🎉 party_popper
☮ peace
🖊 lower_left_ballpoint_pen pen_ballpoint
🖋 lower_left_fountain_pen pen_fountain
😔 pensive_face
👯 people_with_bunny_ears_partying
🤼 people_wrestling wrestlers
🧑 person
🧔 person_beard
🚴 person_biking
⛹ basketball_player person_bouncing_ball person_with_ball
🙇 person_bowing
🧗 person_climbing
🤸 cartwheel person_doing_cartwheel
🤦 face_palm person_facepalming
🙍 person_frowning
🙅 person_gesturing_no
🙆 person_gesturing_ok
💇 person_getting_haircut
💆 person_getting_massage
🏌 golfer person_golfing
🧘 person_in_lotus_position
🧑‍🦽‍➡️ person_in_manual_wheelchair_facing_right
🧑‍🦼‍➡️ person_in_motorized_wheelchair_facing_right
🧖 person_in_steamy_room
🤹 juggler juggling person_juggling
🧎 person_kneeling
🧎‍➡️ person_kneeling_facing_right
🏋 lifter person_lifting_weights weight_lifter
🚵 person_mountain_biking
🤾 handball person_playing_handball
🤽 person_playing_water_polo
🙎 person_pouting person_with_pouting_face
🙋 person_raising_hand
🚣 person_rowing_boat
🏃 person_running
🏃‍➡️ person_running_facing_right
🤷 person_shrugging
🧍 person_standing
🏄 person_surfing
🏊 person_swimming
💁 person_tipping_hand
🚶 person_walking
🚶‍➡️ person_walking_facing_right
👳 person_wearing_turban
👱 person_with_blond_hair
🧑‍🦯‍➡️ person_with_white_cane_facing_right
🐦‍🔥 phoenix
🐷 pig_face
💩 pile_of_poo poo
🔫 pistol
🪅 piñata
⏯ play_pause
🍲 pot_of_food
🚫 prohibited
📽 projector
🧩 puzzle_piece
❓ question_mark
🐰 rabbit_face
🏎 race_car
🏍 racing_motorcycle
☢ radioactive_sign
🛤 railroad_track
✊ raised_fist
🙌 raising_hands
🍎 red_apple
🦰 red_hair red_haired
❤ red_heart
🇦 regional_indicator_a
🇧 regional_indicator_b
🇨 regional_indicator_c
🇩 regional_indicator_d
🇪 regional_indicator_e
🇫 regional_indicator_f
🇬 regional_indicator_g
🇭 regional_indicator_h
🇮 regional_indicator_i
🇯 regional_indicator_j
🇰 regional_indicator_k
🇱 regional_indicator_l
🇲 regional_indicator_m
🇳 regional_indicator_n
🇴 regional_indicator_o
🇵 regional_indicator_p
🇶 regional_indicator_q
🇷 regional_indicator_r
🇸 regional_indicator_s
🇹 regional_indicator_t
🇺 regional_indicator_u
🇻 regional_indicator_v
🇼 regional_indicator_w
🇽 regional_indicator_x
🇾 regional_indicator_y
🇿 regional_indicator_z
😌 relieved_face
🖕 reversed_hand_with_middle_finger_extended
🦏 rhino
➡ right_arrow
🤜 right_facing_fist right_fist
🤖 robot_face
🙄 face_with_rolling_eyes rolling_eyes
🤣 rolling_on_the_floor_laughing
🫜 root_vegetable
🎽 running_shirt
👟 running_shoe
🥗 salad
🎅 santa_claus
🛰 satellite_orbital
⚖ scales
🛴 scooter
♏ scorpio
🥈 second_place second_place_medal
🕖 seven_oclock
🕢 seven_thirty
🤝 shaking_hands
🌾 sheaf_of_rice
🥜 shelled_peanut
 shibuya
🌠 shooting_star
🛍 shopping_bags
🛒 shopping_trolley
🍰 shortcake
🪏 shovel
🤢 sick
🤘 sign_of_the_horns
🕕 six_oclock
🕡 six_thirty
💀 skeleton
🎿 skis
☠ skull_crossbones
🛌 person_in_bed sleeping_accommodation
😴 sleeping_face
😪 sleepy_face
🕵 sleuth_or_spy spy
🙁 slight_frown
🙂 slight_smile
☺ smiling_face
🥰 smiling_face_with_3_hearts
😏 smirking_face
🤧 sneeze
🏔 snow_capped_mountain
☃ snowman2
⚽ soccer_ball
🔜 soon_arrow
♠ spade_suit
🗣 speaking_head_in_silhouette
🗨 speech_left
🐚 spiral_shell
🫟 splatter
🧴 squeeze_bottle
🍜 steaming_bowl
🥙 stuffed_pita
☀ sun
🌇 sunset
🦖 t_rex
👕 t_shirt
🏓 table_tennis
📺 television
🕙 ten_oclock
🕥 ten_thirty
🤒 thermometer_face
🤔 thinking_face
🥉 third_place third_place_medal
🕒 three_oclock
🕞 three_thirty
👎 thumbdown thumbs_down
👍 thumbs_up thumbup
⛈ thunder_cloud_and_rain thunder_cloud_rain
🐯 tiger_face
⏲ timer
🏻 tone1
🏼 tone2
🏽 tone3
🏾 tone4
🏿 tone5
🛠 tools
🔝 top_arrow
🎩 top_hat
⏭ next_track track_next
⏮ previous_track track_previous
™ trade_mark
🚋 tram_car
🕛 twelve_oclock
🕧 twelve_thirty
🕑 two_oclock
🕝 two_thirty
☂ umbrella2
⛱ umbrella_on_ground
😒 unamused_face
🦄 unicorn_face
🔓 unlocked
⬆ up_arrow
↕ up_down_arrow
↖ up_left_arrow
🙃 upside_down
⚱ urn
✌ victory_hand
📼 videocassette
🖖 raised_hand_with_part_between_middle_and_ring_fingers vulcan
🚾 water_closet
🌊 water_wave
👋 waving_hand
🙀 weary_cat
😩 weary_face
🥃 whisky
🦳 white_hair white_haired
🌥 white_sun_behind_cloud white_sun_cloud
🌦 white_sun_behind_cloud_with_rain white_sun_rain_cloud
🌤 white_sun_small_cloud white_sun_with_small_cloud
🥀 wilted_rose
🌬 wind_blowing_face
😉 winking_face
👩‍🦲 woman_bald
🚴‍♀️ woman_biking
⛹️‍♀️ woman_bouncing_ball
🙇‍♀️ woman_bowing
🧗‍♀️ woman_climbing
👷‍♀️ woman_construction_worker
👩‍🦱 woman_curly_haired
🕵️‍♀️ woman_detective
🧝‍♀️ woman_elf
🧚‍♀️ woman_fairy
🙍‍♀️ woman_frowning
🧞‍♀️ woman_genie
🙅‍♀️ woman_gesturing_no
🙆‍♀️ woman_gesturing_ok
💆‍♀️ woman_getting_face_massage
💇‍♀️ woman_getting_haircut
🏌️‍♀️ woman_golfing
💂‍♀️ woman_guard
🧘‍♀️ woman_in_lotus_position
👩‍🦽‍➡️ woman_in_manual_wheelchair_facing_right
👩‍🦼‍➡️ woman_in_motorized_wheelchair_facing_right
👩‍🎄 woman_in_santa_hat
🧖‍♀️ woman_in_steamy_room
🧎‍♀️ woman_kneeling
🧎‍♀️‍➡️ woman_kneeling_facing_right
🕴️‍♀️ woman_levitate
🏋️‍♀️ woman_lifting_weights
🧙‍♀️ woman_mage
🚵‍♀️ woman_mountain_biking
👮‍♀️ woman_police_officer
🙎‍♀️ woman_pouting
🙋‍♀️ woman_raising_hand
👩‍🦰 woman_red_haired
🚣‍♀️ woman_rowing_boat
🏃‍♀️ woman_running
🏃‍♀️‍➡️ woman_running_facing_right
🧍‍♀️ woman_standing
🦸‍♀️ woman_superhero
🦹‍♀️ woman_supervillain
🏄‍♀️ woman_surfing
🏊‍♀️ woman_swimming
💁‍♀️ woman_tipping_hand
🧛‍♀️ woman_vampire
🚶‍♀️ woman_walking
🚶‍♀️‍➡️ woman_walking_facing_right
👳‍♀️ woman_wearing_turban
👩‍🦳 woman_white_haired
👩‍🦯‍➡️ woman_with_white_cane_facing_right
🧟‍♀️ woman_zombie
👢 womans_boot
🥿 womans_flat_shoe
👡 womans_sandal
👯‍♀️ women_with_bunny_ears_partying
🚺 womens_room
😟 worried_face
🛐 worship_symbol
🎁 wrapped_gift
💴 yen_banknote
🤐 zipper_mouth
`

var emojiNames = func() map[string]string {
	names := map[string]string{}
	for text := range strings.Lines(moreEmojis) {
		if fields := strings.Fields(text); len(fields) > 1 {
			for _, name := range fields[1:] {
				names[name] = fields[0]
			}
		}
	}
	return names
}()

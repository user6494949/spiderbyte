# Blinking and talking

Don and the speaking cast (Ms. Okafor, Theo, Kieran, Mum, Lina) are in `Characters/faces/*.glb` with face shape keys (morph targets) from MakeHuman's free CC0 packs **faceunits01** (52 standard facial movements) and **visemes01** (22 mouth shapes for speech sounds). The eyelashes, eyebrows and teeth have matching shapes, so they move with the face.

## Blinking
- Use `eyeBlinkLeft` and `eyeBlinkRight` together.
- Every 2–6 seconds (random), animate the value 0 → 1 → 0 over about 0.15 s.
- Now and then do a double blink.
- Blink more often when the character is surprised.

## Talking (lip sync)
Each line of dialogue drives the mouth shapes:
- **Simple:** follow the loudness of the voice audio with `jawOpen` (0 to 0.5) plus a little `aa_ah_ax_01`.
- **Better:** turn the line's text or audio into phonemes and blend the matching visemes over about 60 ms:
  - `aa_ah_ax_01` (ah)
  - `ey_eh_uh_04` (eh)
  - `y_iy_ih_ix_06` (ee)
  - `ow_08` (oh)
  - `w_uw_07` (oo)
  - `f_v_18` (f/v)
  - `p_b_m_21` (m/b/p, lips closed)
  - `s_z_15` (s)
  - `l_14`, `r_13`, `th_dh_17`, `k_g_ng_20`, `d_t_n_19`, `sh_ch_jh_zh_16`
  - `sil_00` (silence)
- In Unreal 5, MetaHuman's Audio-to-Facial-Animation does this automatically from voice files.

## Expressions
Mix `mouthSmileLeft`/`mouthSmileRight`, `browInnerUp`, `eyeSquintLeft`/`eyeSquintRight` and the rest to show emotion. These use the same names as Apple ARKit's face tracking, so iPhone face capture apps can drive them directly.

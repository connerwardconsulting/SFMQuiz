/* Deployment settings. One file to change per environment. */
window.TS_CONFIG = {
  /* Supabase edge function in the SFM project. Results and check-ins land in the training_style schema. */
  endpoint: "https://hxriayzctfkbuelaumcy.supabase.co/functions/v1/training-style",
  /* Same function: GET ?t=<member link token> returns the member's answers on file. */
  sharedEndpoint: "https://hxriayzctfkbuelaumcy.supabase.co/functions/v1/training-style",
  /* Studio used when the link carries no ?s= */
  defaultStudio: "rsf",
  /* Hub link shown after the result. Hosted inside the quiz hub, so this is relative. Empty hides it. */
  hubUrl: "../?step=personalize",
  /* Look: "auto" follows the phone (dark = Tech Mode, light = Spa Mode); "app" or "spa" forces one. */
  skin: "auto",
  /* true when served inside the member app's web view (same as ?app=1). */
  embedded: false,
  /* Preview builds set this to true: nothing is sent. */
  preview: false
};

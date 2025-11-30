// Allow importing CSS files for side-effects (global CSS imports)
declare module '*.css' {
  const content: { [className: string]: string } & string;
  export default content;
}

declare module '*.scss' {
  const content: { [className: string]: string } & string;
  export default content;
}

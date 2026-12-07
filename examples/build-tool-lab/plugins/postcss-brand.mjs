export default function brandPlugin() {
  return {
    postcssPlugin: 'course-brand-token',
    Declaration(declaration) {
      if (declaration.value.includes('course-brand')) declaration.value = declaration.value.replaceAll('course-brand', '#206b45');
    },
  };
}

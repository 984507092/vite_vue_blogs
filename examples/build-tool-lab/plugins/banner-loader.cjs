module.exports = function bannerLoader(source) {
  const options = this.getOptions();
  if (typeof options.name !== 'string' || !options.name) throw new TypeError('name is required');
  this.cacheable(true);
  const value = source.replaceAll('BUILD_NAME', options.name);
  return 'export default ' + JSON.stringify(value) + ';';
};

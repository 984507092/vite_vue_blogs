function createController({ domain, loginService }) {
  return {
    async login(context) {
      const data = await loginService.login(context.request.body, context.req.socket.remoteAddress);
      context.status = 200;
      context.body = { data };
    },
    list(context) {
      context.status = 200;
      context.body = { data: domain.list(context.state.principal, context.query) };
    }
  };
}
module.exports = { createController };

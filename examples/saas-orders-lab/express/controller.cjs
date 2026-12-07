function createController({ domain, loginService }) {
  return {
    async login(request, response) {
      const data = await loginService.login(request.body, request.socket.remoteAddress);
      response.status(200).json({ data });
    },
    list(request, response) {
      const data = domain.list(request.principal, request.query);
      response.status(200).json({ data });
    }
  };
}
module.exports = { createController };

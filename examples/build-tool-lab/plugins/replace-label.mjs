import * as types from '@babel/types';
export default function replaceLabel() {
  return {
    name: 'replace-course-label',
    visitor: {
      StringLiteral(nodePath) {
        if (nodePath.node.value === '__COURSE__') nodePath.replaceWith(types.stringLiteral('工程化'));
      },
    },
  };
}

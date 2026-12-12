/// <reference types="mocha" />
import { expect } from '@open-wc/testing';
import { sanitizeHtml } from '../src/__internal/utils/sanitize-html.js';

describe('sanitizeHtml', () => {
  it('keeps plain markup', () => {
    const div = document.createElement('div');
    div.append(sanitizeHtml('<b>Bold</b> and <a href="/x">link</a>'));
    expect(div.querySelector('b')?.textContent).to.equal('Bold');
    expect(div.querySelector('a')?.getAttribute('href')).to.equal('/x');
  });

  it('removes scripts, event handlers and javascript URLs', () => {
    const div = document.createElement('div');
    div.append(
      sanitizeHtml(
        '<img src="x" onerror="alert(1)"><script>alert(1)</script><a href="javascript:alert(1)">go</a><iframe src="/"></iframe>',
      ),
    );
    expect(div.querySelector('script')).to.be.null;
    expect(div.querySelector('iframe')).to.be.null;
    expect(div.innerHTML).to.not.contain('onerror');
    expect(div.innerHTML).to.not.contain('javascript:');
  });
});

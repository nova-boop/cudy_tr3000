'use strict';
'require view';
'require form';
'require uci';
'require fs';
'require rpc';
'require network';

var callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: [ 'name' ],
	expect: { '': {} }
});

function getRunning() {
	return callServiceList('fakehttp').then(function (res) {
		var svc = res && res.fakehttp;
		var instances = svc && svc.instances;
		if (!instances)
			return false;
		for (var k in instances)
			if (instances[k] && instances[k].running)
				return true;
		return false;
	}).catch(function () { return false; });
}

function getRules() {
	return fs.exec('/usr/libexec/fakehttp-nft.sh', [ 'status' ])
		.then(function (res) { return (res && res.stdout) || ''; })
		.catch(function () { return ''; });
}

return view.extend({
	load: function () {
		return Promise.all([
			uci.load('fakehttp'),
			L.resolveDefault(network.getDevices(), [])
		]);
	},

	render: function (data) {
		var devices = data[1] || [];
		var m, s, o;

		m = new form.Map('fakehttp', _('FakeHTTP'),
			_('Obfuscate the TCP handshake as HTTP(S) to evade DPI. Only handshake packets of the configured targets are queued.'));

		s = m.section(form.NamedSection, 'main', 'fakehttp', _('Settings'));
		s.anonymous = true;

		o = s.option(form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.option(form.Value, 'fakehost', _('Obfuscation hostname'));
		o.placeholder = 'cdn.jsdelivr.net';
		o.rmempty = false;

		o = s.option(form.ListValue, 'out_iface', _('Outbound interface'));
		o.value('', _('auto-detect default WAN'));
		devices.forEach(function (dev) {
			var name = dev.getName();
			o.value(name, name);
		});

		o = s.option(form.Value, 'nfqueue_num', _('NFQUEUE number'));
		o.datatype = 'port';
		o.placeholder = '512';
		o.rmempty = false;

		o = s.option(form.Value, 'default_port', _('Default target port'));
		o.datatype = 'port';
		o.placeholder = '443';
		o.rmempty = false;

		o = s.option(form.Flag, 'enable_ipv6', _('Enable IPv6'));
		o.default = '1';
		o.rmempty = false;

		o = s.option(form.Flag, 'enable_log', _('Write log file'));

		o = s.option(form.Value, 'log_file', _('Log file'));
		o.depends('enable_log', '1');
		o.placeholder = '/tmp/fakehttp.log';

		o = s.option(form.Value, 'fwmark', _('fwmark (hex, default 0x8000)'));
		o.placeholder = '0x8000';
		o.rmempty = true;

		o = s.option(form.Value, 'fwmask', _('fwmask (hex, empty = fwmark)'));
		o.placeholder = '0x8000';
		o.rmempty = true;

		o = s.option(form.Value, 'extra_args', _('Extra arguments'));
		o.rmempty = true;

		o = s.option(form.DynamicList, 'target', _('Targets'),
			_('Remote proxy server and port, e.g. example.com:443, 1.2.3.4:443 or [2001:db8::1]:443. Do not use 127.0.0.1.'));
		o.placeholder = 'example.com:443';
		o.rmempty = true;

		var statusContent = E('div', { 'id': 'fakehttp-status' }, _('Loading...'));
		var statusBox = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('Status')),
			statusContent
		]);

		function updateStatus() {
			Promise.all([ getRunning(), getRules() ]).then(function (res) {
				statusContent.innerHTML = '';
				statusContent.appendChild(E('p', {}, [
					_('Service: '),
					E('strong', {}, res[0] ? _('running') : _('stopped'))
				]));
				statusContent.appendChild(E('pre', { 'style': 'white-space:pre-wrap' },
					res[1] || _('Rule table not active')));
			});
		}

		var refresh = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'click': function (ev) { ev.preventDefault(); updateStatus(); }
		}, _('Refresh status'));

		updateStatus();

		return E('div', {}, [
			statusBox,
			E('div', { 'class': 'cbi-section' }, [ refresh ]),
			m.render()
		]);
	}
});

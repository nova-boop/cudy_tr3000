'use strict';
'require view';
'require form';
'require uci';
'require fs';
'require rpc';
'require tools.widgets as widgets';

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
			getRunning(),
			getRules()
		]);
	},

	render: function (data) {
		var running = data[1];
		var rules = data[2];
		var m, s, o;

		m = new form.Map('fakehttp', _('FakeHTTP'),
			_('Obfuscate the TCP handshake as HTTP(S) to evade DPI. Only handshake packets of the configured targets are queued.'));

		s = m.section(form.NamedSection, 'main', 'fakehttp', _('Settings'));
		s.anonymous = true;

		o = s.option(form.Flag, 'enabled', _('Enable'),
			_('Enable the FakeHTTP service and install its nftables rules.'));
		o.rmempty = false;

		o = s.option(form.Value, 'fakehost', _('Obfuscation hostname'),
			_('Hostname used to build the fake HTTP(S) payload.'));
		o.placeholder = 'cdn.jsdelivr.net';
		o.rmempty = false;

		o = s.option(widgets.DeviceSelect, 'out_iface', _('Outbound interface'),
			_('Leave empty to auto-detect the default WAN interface.'));
		o.rmempty = true;

		o = s.option(form.Value, 'nfqueue_num', _('NFQUEUE number'),
			_('Netfilter queue number used to hand packets to the daemon.'));
		o.datatype = 'port';
		o.placeholder = '512';
		o.rmempty = false;

		o = s.option(form.Value, 'default_port', _('Default target port'),
			_('Port used for targets that do not specify one.'));
		o.datatype = 'port';
		o.placeholder = '443';
		o.rmempty = false;

		o = s.option(form.Flag, 'enable_ipv6', _('Enable IPv6'),
			_('Also resolve and match IPv6 addresses of the configured targets.'));
		o.default = '1';
		o.rmempty = false;

		o = s.option(form.Flag, 'enable_log', _('Write log file'),
			_('Write the daemon log to a file instead of the system log.'));
		o.rmempty = false;

		o = s.option(form.Value, 'log_file', _('Log file'));
		o.depends('enable_log', '1');
		o.placeholder = '/tmp/fakehttp.log';
		o.rmempty = true;

		o = s.option(form.Value, 'fwmark', _('fwmark (hex)'),
			_('Firewall mark set on generated packets so they bypass the queue again. Empty means the built-in default.'));
		o.placeholder = '0x8000';
		o.rmempty = true;

		o = s.option(form.Value, 'fwmask', _('fwmask (hex)'),
			_('Mask for fwmark. Empty means the same value as fwmark.'));
		o.placeholder = '0x8000';
		o.rmempty = true;

		o = s.option(form.Value, 'extra_args', _('Extra arguments'),
			_('Additional command line arguments passed to the daemon.'));
		o.rmempty = true;

		o = s.option(form.DynamicList, 'target', _('Targets'),
			_('Remote proxy servers to obfuscate, one per line. Formats: domain, domain:port, IPv4:port or [IPv6]:port. Do not use 127.0.0.1.'));
		o.placeholder = 'example.com:443';
		o.rmempty = true;

		var statusBox = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('Status')),
			E('p', {}, [
				_('Service: '),
				E('strong', {}, running ? _('running') : _('stopped'))
			]),
			E('pre', { 'style': 'white-space:pre-wrap' }, rules || _('Rule table not active'))
		]);

		return Promise.all([ statusBox, m.render() ]);
	}
});

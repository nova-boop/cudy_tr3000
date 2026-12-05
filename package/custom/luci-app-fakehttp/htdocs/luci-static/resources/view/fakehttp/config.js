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

function getDebug() {
	return fs.exec('/usr/libexec/fakehttp-nft.sh', [ 'debug', 'status' ])
		.then(function (res) { return (res && res.stdout) || ''; })
		.catch(function () { return ''; });
}

function getLog() {
	var path = uci.get('fakehttp', 'main', 'log_file') || '/tmp/fakehttp.log';
	var enabled = uci.get('fakehttp', 'main', 'enable_log');
	if (enabled !== '1')
		return Promise.resolve(_('Log file is disabled. Enable "Write log file" and restart the service to collect logs.'));
	return fs.read(path)
		.then(function (res) { return res || ''; })
		.catch(function () { return _('Log file not found: ') + path; });
}

/* 目标地址校验：域名 / 域名:端口 / IPv4[:端口] / [IPv6][:端口] */
function validateTarget(section_id, value) {
	var v = String(value || '').trim();
	var host, port, colon, end, isIPv6 = false;

	if (!v)
		return _('empty target');

	if (v.charAt(0) == '[') {
		end = v.indexOf(']');
		if (end < 0)
			return _('malformed IPv6 address, expected [address] or [address]:port');
		host = v.substring(1, end);
		port = v.substring(end + 1);
		if (port.charAt(0) == ':')
			port = port.substring(1);
		else if (port.length)
			return _('malformed IPv6 address, expected [address] or [address]:port');
		if (!/^[0-9a-fA-F:]+$/.test(host))
			return _('not a valid IPv6 address');
		isIPv6 = true;
	} else if ((v.match(/:/g) || []).length > 1) {
		/* 裸 IPv6（无方括号），整串就是地址，不含端口 */
		host = v;
		port = '';
		if (!/^[0-9a-fA-F:]+$/.test(host))
			return _('not a valid IPv6 address');
		isIPv6 = true;
	} else {
		colon = v.lastIndexOf(':');
		if (colon > 0) {
			host = v.substring(0, colon);
			port = v.substring(colon + 1);
		} else {
			host = v;
			port = '';
		}
	}

	if (port.length && (!/^[0-9]{1,5}$/.test(port) || parseInt(port, 10) < 1 || parseInt(port, 10) > 65535))
		return _('port must be between 1 and 65535');

	if (isIPv6)
		return true;

	if (/^[0-9.]+$/.test(host)) {
		if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host))
			return _('not a valid IPv4 address');
	} else if (!/^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/.test(host))
		return _('not a valid domain name');

	return true;
}

function validateHex(section_id, value) {
	var v = String(value || '').trim();
	if (!v)
		return true;
	if (/^(0[xX])?[0-9a-fA-F]+$/.test(v))
		return true;
	return _('not a valid hexadecimal number, e.g. 0x8000');
}

return view.extend({
	load: function () {
		return Promise.all([
			uci.load('fakehttp'),
			getRunning(),
			getRules(),
			getDebug(),
			getLog()
		]);
	},

	render: function (data) {
		var running = data[1];
		var rules = data[2];
		var debug = data[3];
		var log = data[4];
		var m, s, o;

		m = new form.Map('fakehttp', _('FakeHTTP'),
			_('Obfuscate the TCP handshake as HTTP(S) to evade DPI. Only handshake packets of the configured targets are queued, so throughput impact is minimal.'));

		s = m.section(form.NamedSection, 'main', 'fakehttp');
		s.anonymous = true;

		s.tab('settings', _('Settings'));
		s.tab('targets', _('Targets'));
		s.tab('status', _('Status and Log'));

		/* ---------------- Settings ---------------- */

		o = s.taboption('settings', form.Flag, 'enabled', _('Enable'),
			_('Master switch. The service only starts and installs its nftables rules when this is enabled.'));

		o = s.taboption('settings', form.Value, 'fakehost', _('Obfuscation hostname'),
			_('Hostname used to build the fake HTTP(S) payload, e.g. "cdn.jsdelivr.net". Use a well known site so the payload looks normal to a DPI.'));

		o = s.taboption('settings', widgets.DeviceSelect, 'out_iface', _('Outbound interface'),
			_('Physical NIC used for outbound traffic, e.g. "eth1" or "pppoe-wan". Leave empty to auto-detect the default WAN interface.'));

		o = s.taboption('settings', form.Value, 'nfqueue_num', _('NFQUEUE number'),
			_('Netfilter queue number used to hand packets to the daemon, e.g. "512". Must be free and within 1-65535.'));
		o.datatype = 'port';
		o.placeholder = '512';
		o.rmempty = false;

		o = s.taboption('settings', form.Value, 'default_port', _('Default target port'),
			_('Port used for targets that do not specify one, e.g. "443". Most proxy servers listen on 443, 2083 or 8443.'));
		o.datatype = 'port';
		o.placeholder = '443';
		o.rmempty = false;

		o = s.taboption('settings', form.Flag, 'enable_ipv6', _('Enable IPv6'),
			_('Also resolve and match the IPv6 addresses of the configured targets.'));

		o = s.taboption('settings', form.Flag, 'enable_log', _('Write log file'),
			_('Write the daemon log to a file instead of the system log. Note that the file lives in tmpfs and consumes RAM.'));

		o = s.taboption('settings', form.Value, 'log_file', _('Log file'),
			_('Path of the log file, e.g. "/tmp/fakehttp.log". Only available when the log file is enabled.'));
		o.depends('enable_log', '1');
		o.placeholder = '/tmp/fakehttp.log';
		o.rmempty = true;

		o = s.taboption('settings', form.Value, 'fwmark', _('fwmark (hex)'),
			_('Firewall mark set on the packets generated by the daemon, e.g. "0x8000". It is used to let those packets bypass the queue again and avoid a loop. Leave empty for the built-in default.'));
		o.placeholder = '0x8000';
		o.rmempty = true;
		o.validate = validateHex;

		o = s.taboption('settings', form.Value, 'fwmask', _('fwmask (hex)'),
			_('Mask applied when matching fwmark, e.g. "0x8000". Leave empty to use the same value as fwmark.'));
		o.placeholder = '0x8000';
		o.rmempty = true;
		o.validate = validateHex;

		o = s.taboption('settings', form.Value, 'extra_args', _('Extra arguments'),
			_('Additional command line arguments passed to the daemon, e.g. "-r 3 -t 5". Keep empty unless you know what you are doing.'));

		/* ---------------- Targets ---------------- */

		o = s.taboption('targets', form.DynamicList, 'target', _('Targets'),
			_('Remote proxy servers to obfuscate. One per line. Accepted formats: ' +
			   '"example.com", "example.com:443", "1.2.3.4:443", "[2001:db8::1]:443". ' +
			   'The address must be the real remote proxy server, never 127.0.0.1.'));
		o.placeholder = 'example.com:443';
		o.rmempty = true;
		o.validate = validateTarget;

		/* ---------------- Status and Log ---------------- */

		o = s.taboption('status', form.DummyValue, '_service', _('Service state'));
		o.cfgvalue = function () {
			return running ? _('running') : _('stopped');
		};

		o = s.taboption('status', form.DummyValue, '_rules', _('nftables rules'));
		o.rawhtml = true;
		o.cfgvalue = function () {
			return '<pre style="white-space:pre-wrap;max-height:24em;overflow:auto">' +
				escapeHTML(rules || _('Rule table not active')) + '</pre>';
		};

		o = s.taboption('status', form.DummyValue, '_debug', _('Debug counters'));
		o.rawhtml = true;
		o.cfgvalue = function () {
			return '<pre style="white-space:pre-wrap;max-height:16em;overflow:auto">' +
				escapeHTML(debug || _('Debug rules not active')) + '</pre>';
		};

		o = s.taboption('status', form.DummyValue, '_log', _('Log'));
		o.rawhtml = true;
		o.cfgvalue = function () {
			return '<pre style="white-space:pre-wrap;max-height:24em;overflow:auto">' +
				escapeHTML(log || _('(empty)')) + '</pre>';
		};

		return m.render();
	}
});

function escapeHTML(s) {
	return String(s)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}
